import pytest
import pytest_asyncio
from app.db.enterprise import (
    postgres_client,
    redis_client,
    mongo_client,
    cassandra_client,
    neo4j_client,
    elastic_client,
    init_enterprise_databases,
    close_enterprise_databases,
    get_enterprise_health,
)


@pytest.mark.asyncio
async def test_enterprise_db_initialization_and_health():
    """Verify that all 6 databases initialize without crashing (fallback mode when offline)."""
    status = await init_enterprise_databases()
    assert isinstance(status, dict)
    assert len(status) == 6

    health = await get_enterprise_health()
    assert "postgres" in health
    assert "redis" in health
    assert "mongo" in health
    assert "cassandra" in health
    assert "neo4j" in health
    assert "elastic" in health

    for db_name, report in health.items():
        assert report["status"] == "healthy"
        assert report["latency_ms"] >= 0.0


@pytest.mark.asyncio
async def test_postgres_client_crud_and_audit():
    """Test Postgres user management, audit logging, and master call recording."""
    # Find pre-seeded admin
    admin = await postgres_client.get_user_by_email("admin@tunechecker.enterprise")
    assert admin is not None
    assert admin["role"] == "ADMIN"

    # Create new user
    user = await postgres_client.create_user(
        email="test_analyst@tunechecker.enterprise",
        hashed_password="hashed_secret_test",
        full_name="Test Compliance Analyst",
        role="MANAGER",
    )
    assert user["id"].startswith("usr-")
    assert user["role"] == "MANAGER"

    # Verify retrieval
    found = await postgres_client.get_user_by_id(user["id"])
    assert found is not None
    assert found["email"] == "test_analyst@tunechecker.enterprise"

    # List users
    users = await postgres_client.list_users()
    assert len(users) >= 4

    # Record audit log
    audit = await postgres_client.record_audit(
        action="USER_LOGIN",
        actor_id=user["id"],
        details={"ip": "127.0.0.1", "device": "Desktop"},
    )
    assert audit["id"].startswith("aud-")
    assert audit["action"] == "USER_LOGIN"

    # Record master call
    call = await postgres_client.record_call_master(
        call_id="call-test-master-01",
        rep_id=user["id"],
        customer_name="Global Logistics Corp",
        customer_phone="+1-555-0199",
        duration_ms=180000,
        verdict="GREEN",
        compliance_score=0.96,
    )
    assert call["id"] == "call-test-master-01"
    calls = await postgres_client.list_calls_master(rep_id=user["id"])
    assert len(calls) == 1
    assert calls[0]["compliance_score"] == 0.96


@pytest.mark.asyncio
async def test_redis_client_kv_and_sliding_window_rate_limiter():
    """Test Redis key-value, JSON caching, and high-performance sliding window limiter."""
    # KV operations
    await redis_client.set("cache:test_key", "active_session_token", ex=30)
    val = await redis_client.get("cache:test_key")
    assert val == "active_session_token"

    exists = await redis_client.exists("cache:test_key")
    assert exists is True

    # JSON caching
    await redis_client.set_json("cache:user_profile", {"id": "123", "score": 98.5})
    cached_obj = await redis_client.get_json("cache:user_profile")
    assert cached_obj == {"id": "123", "score": 98.5}

    # Sliding-window rate limiter
    client_ip = "192.168.1.100"
    # Allow up to 3 requests per 5-second window
    allowed1, remaining1, _ = await redis_client.check_rate_limit(client_ip, max_requests=3, window_seconds=5)
    assert allowed1 is True
    assert remaining1 == 2

    allowed2, remaining2, _ = await redis_client.check_rate_limit(client_ip, max_requests=3, window_seconds=5)
    assert allowed2 is True
    assert remaining2 == 1

    allowed3, remaining3, _ = await redis_client.check_rate_limit(client_ip, max_requests=3, window_seconds=5)
    assert allowed3 is True
    assert remaining3 == 0

    # 4th request must be rejected
    allowed4, remaining4, reset_after = await redis_client.check_rate_limit(client_ip, max_requests=3, window_seconds=5)
    assert allowed4 is False
    assert remaining4 == 0
    assert reset_after > 0.0

    # Clean up
    await redis_client.delete("cache:test_key", "cache:user_profile")


@pytest.mark.asyncio
async def test_mongo_client_documents():
    """Test MongoDB transcript document storage and rich LLM analysis payload storage."""
    call_id = "call-mongo-test-01"
    utterances = [
        {"speaker": "rep", "text": "Hello, thank you for reaching enterprise support.", "start_ms": 0, "end_ms": 3500},
        {"speaker": "customer", "text": "I need assistance with contract SLA terms.", "start_ms": 4000, "end_ms": 7500},
    ]

    # Store transcript
    doc = await mongo_client.store_transcript(
        call_id=call_id,
        utterances=utterances,
        raw_response={"model": "faster-whisper", "language": "en"},
        metadata={"customer_id": "cust-01"},
    )
    assert doc["call_id"] == call_id
    assert doc["utterance_count"] == 2

    retrieved = await mongo_client.get_transcript(call_id)
    assert retrieved is not None
    assert len(retrieved["utterances"]) == 2

    # Store analysis payload
    analysis_doc = await mongo_client.store_analysis_payload(
        call_id=call_id,
        prompt="Analyze sales tone and compliance for rep utterances...",
        raw_llm_output='{"verdict": "GREEN", "compliance_score": 0.95}',
        tone_verdict="GREEN",
        evidence_items=[{"utterance_index": 0, "quote": "Hello, thank you for reaching enterprise support."}],
        action_items=[{"description": "Follow up on SLA contract terms", "owner": "rep"}],
    )
    assert analysis_doc["tone_verdict"] == "GREEN"

    retrieved_analysis = await mongo_client.get_analysis_payload(call_id)
    assert retrieved_analysis is not None
    assert len(retrieved_analysis["action_items"]) == 1


@pytest.mark.asyncio
async def test_cassandra_telemetry_time_series():
    """Test Cassandra high-throughput acoustic telemetry ingestion and summary statistics."""
    call_id = "call-cass-test-01"
    # Simulate 50 frames of 100ms acoustic telemetry
    points = [
        {
            "offset_ms": i * 100,
            "speaker": "rep" if i % 2 == 0 else "customer",
            "f0_hz": 160.0 + (i % 20),
            "rms_dbfs": -22.5 + (i % 5),
            "zcr": 0.045,
            "energy": 0.75,
        }
        for i in range(50)
    ]

    inserted_count = await cassandra_client.insert_telemetry_batch(call_id, points)
    assert inserted_count == 50

    # Retrieve range
    slice_points = await cassandra_client.get_telemetry(call_id, start_ms=500, end_ms=1500)
    assert len(slice_points) == 11

    # Retrieve summary
    summary = await cassandra_client.get_telemetry_summary(call_id)
    assert summary["total_frames"] == 50
    assert summary["min_f0_hz"] >= 160.0
    assert summary["avg_f0_hz"] > 0.0
    assert summary["speech_active_ratio"] > 0.0


@pytest.mark.asyncio
async def test_neo4j_graph_relationships_and_churn():
    """Test Neo4j org hierarchy, rep-customer graph, and churn risk detection."""
    # Read full graph
    graph = await neo4j_client.get_full_graph()
    assert "nodes" in graph
    assert "links" in graph
    assert len(graph["nodes"]) >= 6

    # Create new rep and customer
    await neo4j_client.create_rep("rep-test-99", "Sara Jenkins", "sara@tunechecker.enterprise", manager_id="mgr-01")
    await neo4j_client.create_customer("cust-test-99", "MegaRetail Group", "MegaRetail", churn_risk="HIGH", health_score=40)

    # Link call
    await neo4j_client.link_call(
        rep_id="rep-test-99",
        customer_id="cust-test-99",
        call_id="call-graph-test-01",
        verdict="RED",
        duration_ms=210000,
        compliance_score=0.48,
    )

    # Churn risk analysis
    churn_graph = await neo4j_client.get_churn_risk_graph()
    assert len(churn_graph) >= 2
    churn_cust_ids = [c["customer"]["id"] for c in churn_graph]
    assert "cust-test-99" in churn_cust_ids


@pytest.mark.asyncio
async def test_elasticsearch_lightning_search_and_highlighting():
    """Test Elasticsearch full-text search with highlighting and latency measurement."""
    # Search for term present in seeded transcripts
    res = await elastic_client.search_transcripts("enterprise SLA discount")
    assert res["total"] >= 1
    assert res["took_ms"] >= 0.0
    assert len(res["hits"]) >= 1

    top_hit = res["hits"][0]
    assert "call_id" in top_hit
    assert "<mark" in top_hit["snippet"]

    # Index new call transcript
    await elastic_client.index_transcript(
        call_id="call-es-custom-01",
        utterances=[
            {"speaker": "rep", "text": "Let us schedule the SOC2 compliance vulnerability review."}
        ],
        metadata={"customer_name": "CyberDefense Inc", "verdict": "GREEN"},
    )

    res2 = await elastic_client.search_transcripts("vulnerability review")
    assert any(h["call_id"] == "call-es-custom-01" for h in res2["hits"])
