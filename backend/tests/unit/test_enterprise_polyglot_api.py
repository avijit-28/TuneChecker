"""Unit tests for Enterprise Polyglot API endpoints & Enterprise Service."""

import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.services.enterprise_service import enterprise_service


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.mark.asyncio
async def test_enterprise_health():
    """Verify health check across all 6 databases."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/v1/enterprise/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] in ("healthy", "degraded")
        dbs = data["databases"]
        for expected_db in ["postgres", "redis", "mongo", "cassandra", "neo4j", "elastic"]:
            assert expected_db in dbs
            assert dbs[expected_db]["status"] == "healthy"


@pytest.mark.asyncio
async def test_enterprise_overview():
    """Verify system overview returns aggregated multi-database metrics."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/v1/enterprise/overview")
        assert res.status_code == 200
        data = res.json()
        assert "databases" in data
        assert "metrics" in data
        assert "users_count" in data["metrics"]
        assert "cached_keys_count" in data["metrics"]


@pytest.mark.asyncio
async def test_elasticsearch_fulltext_search():
    """Verify lightning search endpoint with query, highlighting, and took_ms latency metrics."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Search for a seeded keyword like "Logistics" or "SLA"
        res = await client.get("/api/v1/enterprise/search?q=SLA")
        assert res.status_code == 200
        data = res.json()
        assert data["query"] == "SLA"
        assert data["total"] >= 1
        assert len(data["hits"]) >= 1
        assert "took_ms" in data
        assert data["took_ms"] >= 0
        first_hit = data["hits"][0]
        assert "call_id" in first_hit
        assert "snippet" in first_hit
        assert "<mark" in first_hit["snippet"] or "SLA" in first_hit["snippet"]


@pytest.mark.asyncio
async def test_cassandra_telemetry_flow():
    """Verify Cassandra time-series ingestion and querying."""
    test_call = "call-test-telemetry-001"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Batch ingest
        batch_payload = {
            "points": [
                {"offset_ms": 0, "speaker": "agent", "f0_hz": 182.5, "rms_dbfs": -22.4, "zcr": 0.08, "energy": 0.3},
                {"offset_ms": 100, "speaker": "agent", "f0_hz": 185.0, "rms_dbfs": -21.8, "zcr": 0.085, "energy": 0.32},
                {"offset_ms": 200, "speaker": "customer", "f0_hz": 210.0, "rms_dbfs": -18.2, "zcr": 0.09, "energy": 0.45},
            ]
        }
        res_batch = await client.post(f"/api/v1/enterprise/telemetry/{test_call}/batch", json=batch_payload)
        assert res_batch.status_code == 201
        assert res_batch.json()["inserted_count"] == 3

        # 2. Query telemetry
        res_get = await client.get(f"/api/v1/enterprise/telemetry/{test_call}")
        assert res_get.status_code == 200
        data = res_get.json()
        assert data["call_id"] == test_call
        assert data["count"] >= 3
        assert len(data["points"]) >= 3
        assert data["summary"] is not None
        assert data["summary"]["voiced_frames"] >= 3

        # 3. Summary endpoint
        res_sum = await client.get(f"/api/v1/enterprise/telemetry/{test_call}/summary")
        assert res_sum.status_code == 200
        sum_data = res_sum.json()
        assert sum_data["total_frames"] >= 3
        assert sum_data["avg_f0_hz"] > 100.0


@pytest.mark.asyncio
async def test_cassandra_telemetry_generator():
    """Verify synthetic telemetry generation for immediate visualization."""
    synth_call = "call-synth-vis-002"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.post(
            f"/api/v1/enterprise/telemetry/{synth_call}/generate",
            json={"duration_ms": 5000, "agent_pitch_base": 170.0, "customer_pitch_base": 220.0},
        )
        assert res.status_code == 201
        assert res.json()["generated_frames"] == 50  # 5000ms / 100ms = 50 frames


@pytest.mark.asyncio
async def test_neo4j_relationship_graph():
    """Verify Neo4j graph nodes and links for RelationshipGraph visualizer."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.get("/api/v1/enterprise/graph")
        assert res.status_code == 200
        data = res.json()
        assert "nodes" in data
        assert "links" in data
        assert len(data["nodes"]) >= 5
        assert len(data["links"]) >= 5

        # Check churn risk graph endpoint
        res_risk = await client.get("/api/v1/enterprise/graph/churn-risk")
        assert res_risk.status_code == 200
        risk_data = res_risk.json()
        assert isinstance(risk_data, list)
        assert len(risk_data) >= 1
        assert any(item["customer"]["churn_risk"] == "HIGH" for item in risk_data)


@pytest.mark.asyncio
async def test_neo4j_link_call():
    """Verify linking call to sales rep and customer in the graph."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        payload = {
            "rep_id": "rep-01",
            "customer_id": "cust-01",
            "call_id": "call-graph-link-001",
            "verdict": "GREEN",
            "duration_ms": 195000,
            "compliance_score": 0.96,
        }
        res = await client.post("/api/v1/enterprise/graph/link-call", json=payload)
        assert res.status_code == 200
        assert res.json()["status"] == "linked"


@pytest.mark.asyncio
async def test_mongo_transcripts_and_analysis_payload():
    """Verify MongoDB document store for transcripts and LLM prompts."""
    call_id = "call-doc-store-test"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Store transcript
        t_payload = {
            "utterances": [
                {"speaker": "agent", "text": "Welcome to enterprise support.", "start_ms": 0, "end_ms": 2000},
                {"speaker": "customer", "text": "I need help with API keys.", "start_ms": 2200, "end_ms": 4500},
            ],
            "raw_response": {"model": "whisper-large-v3"},
            "metadata": {"customer_name": "Apex Test", "verdict": "GREEN"},
        }
        res_store = await client.post(f"/api/v1/enterprise/transcripts/{call_id}", json=t_payload)
        assert res_store.status_code == 201

        # 2. Get transcript
        res_get = await client.get(f"/api/v1/enterprise/transcripts/{call_id}")
        assert res_get.status_code == 200
        doc = res_get.json()
        assert doc["call_id"] == call_id
        assert len(doc["utterances"]) == 2

        # 3. Store LLM analysis payload
        a_payload = {
            "prompt": "Evaluate sales call tone and compliance.",
            "raw_llm_output": '{"verdict": "GREEN", "compliance": 0.95}',
            "tone_verdict": "GREEN",
            "evidence_items": [{"quote": "Welcome to enterprise support", "category": "greeting"}],
            "action_items": [{"action": "Send API key documentation"}],
        }
        res_analysis = await client.post(f"/api/v1/enterprise/analysis-payload/{call_id}", json=a_payload)
        assert res_analysis.status_code == 201

        # 4. Get LLM analysis payload
        res_get_a = await client.get(f"/api/v1/enterprise/analysis-payload/{call_id}")
        assert res_get_a.status_code == 200
        adoc = res_get_a.json()
        assert adoc["tone_verdict"] == "GREEN"
        assert len(adoc["evidence_items"]) == 1


@pytest.mark.asyncio
async def test_postgres_orgs_and_audit_logs():
    """Verify PostgreSQL organization listing and audit trail."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Organizations
        res_orgs = await client.get("/api/v1/enterprise/organizations")
        assert res_orgs.status_code == 200
        orgs = res_orgs.json()
        assert len(orgs) >= 1
        assert orgs[0]["id"] == "org-default"

        # Users
        res_users = await client.get("/api/v1/enterprise/users")
        assert res_users.status_code == 200
        users = res_users.json()
        assert len(users) >= 3

        # Record audit
        audit_payload = {
            "action": "COMPLIANCE_REVIEW_EXPORTED",
            "details": {"format": "pdf", "retention_days": 365},
            "call_id": "call-audit-pg-001",
        }
        res_audit = await client.post("/api/v1/enterprise/audit-logs", json=audit_payload)
        assert res_audit.status_code == 201
        assert res_audit.json()["action"] == "COMPLIANCE_REVIEW_EXPORTED"

        # List audits
        res_list = await client.get("/api/v1/enterprise/audit-logs?call_id=call-audit-pg-001")
        assert res_list.status_code == 200
        assert len(res_list.json()) >= 1


@pytest.mark.asyncio
async def test_redis_cache_and_session_state():
    """Verify Redis caching for call audit summaries and active session state."""
    call_id = "call-redis-cache-001"
    session_id = "sess-analyst-abc-123"

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Audit summary on cold cache -> cached: False
        res1 = await client.get(f"/api/v1/enterprise/audit-summary/{call_id}")
        assert res1.status_code == 200
        assert res1.json()["cached"] is False

        # 2. Second request -> cached: True (served instantly from Redis)
        res2 = await client.get(f"/api/v1/enterprise/audit-summary/{call_id}")
        assert res2.status_code == 200
        assert res2.json()["cached"] is True

        # 3. Invalidate cache
        res_del = await client.delete(f"/api/v1/enterprise/audit-summary/{call_id}/cache")
        assert res_del.status_code == 200
        assert res_del.json()["cache_cleared"] is True

        # 4. Session state store & fetch
        sess_data = {"active_call_id": call_id, "waveform_zoom": 1.5, "filters": {"verdict": "GREEN"}}
        res_sess_post = await client.post(
            f"/api/v1/enterprise/session/{session_id}",
            json={"data": sess_data, "ttl_seconds": 1800},
        )
        assert res_sess_post.status_code == 200
        assert res_sess_post.json()["exists"] is True

        res_sess_get = await client.get(f"/api/v1/enterprise/session/{session_id}")
        assert res_sess_get.status_code == 200
        assert res_sess_get.json()["data"]["active_call_id"] == call_id
