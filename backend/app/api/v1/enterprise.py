"""Enterprise Polyglot Router.

Exposes low-latency REST endpoints routing to:
- PostgreSQL (Users, Orgs, Master Calls, Audit Logs)
- Redis (Fast Caching, Active Sessions)
- MongoDB (Utterance Transcripts, Rich LLM Prompts)
- Cassandra (Acoustic Telemetry Time-Series F0, RMS, ZCR)
- Neo4j (Relationship Graph, Churn Risk Analytics)
- Elasticsearch (Lightning Full-Text Search with Highlighting)
"""

from __future__ import annotations
import logging
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status

from app.schemas.enterprise import (
    SearchResponse,
    TelemetryResponse,
    TelemetrySummary,
    TelemetryBatchRequest,
    TelemetryGenerateRequest,
    GraphResponse,
    ChurnRiskItem,
    LinkCallRequest,
    CreateRepRequest,
    CreateCustomerRequest,
    TranscriptStoreRequest,
    AnalysisPayloadStoreRequest,
    AuditRecordRequest,
    CallMasterRecordRequest,
    AuditSummaryResponse,
    SessionStateRequest,
    SessionStateResponse,
    EnterpriseHealthResponse,
    EnterpriseOverviewResponse,
)
from app.services.enterprise_service import enterprise_service
from app.core.security import get_current_user, User, UserRole

logger = logging.getLogger("tunechecker.api.enterprise")

router = APIRouter(prefix="/enterprise", tags=["Enterprise Polyglot Database Platform"])


# =============================================================================
# 1. Health & Platform Overview
# =============================================================================

@router.get(
    "/health",
    response_model=EnterpriseHealthResponse,
    summary="Multi-Database Cluster Health Status",
)
async def get_enterprise_health_status() -> EnterpriseHealthResponse:
    """Check connection status and round-trip query latency for all 6 database backends."""
    health = await enterprise_service.get_system_health()
    all_healthy = all(
        isinstance(v, dict) and v.get("status") == "healthy"
        for v in health.values()
    )
    return EnterpriseHealthResponse(
        status="healthy" if all_healthy else "degraded",
        databases=health,
    )


@router.get(
    "/overview",
    response_model=EnterpriseOverviewResponse,
    summary="Enterprise Polyglot System Metrics & Counts",
)
async def get_enterprise_overview() -> EnterpriseOverviewResponse:
    """Collect aggregated statistics across PostgreSQL, Redis, MongoDB, Cassandra, Neo4j, and Elasticsearch."""
    overview = await enterprise_service.get_system_overview()
    return EnterpriseOverviewResponse(
        databases=overview["databases"],
        metrics=overview["metrics"],
        timestamp=overview["timestamp"],
    )


# =============================================================================
# 2. Elasticsearch: Lightning Full-Text Transcript Search (<15ms)
# =============================================================================

@router.get(
    "/search",
    response_model=SearchResponse,
    summary="Lightning Full-Text Transcript Search with Term Highlighting",
)
async def search_enterprise_transcripts(
    q: str = Query(..., min_length=1, description="Search terms across call transcripts"),
    verdict: Optional[str] = Query(None, description="Filter by verdict: GREEN, RED, AMBER"),
    rep_name: Optional[str] = Query(None, description="Filter by sales representative"),
    limit: int = Query(20, ge=1, le=100, description="Max search hits to return"),
) -> SearchResponse:
    """High-speed Elasticsearch full-text search with keyword highlighting and query latency metrics."""
    filters: Dict[str, Any] = {}
    if verdict:
        filters["verdict"] = verdict.upper()
    if rep_name:
        filters["rep_name"] = rep_name

    res = await enterprise_service.search_transcripts(query=q, filters=filters, limit=limit)
    return SearchResponse(
        query=q,
        total=res["total"],
        hits=res["hits"],
        took_ms=res["took_ms"],
        engine=res["engine"],
    )


# =============================================================================
# 3. Cassandra: Acoustic Telemetry Time-Series (100ms frames)
# =============================================================================

@router.get(
    "/telemetry/{call_id}",
    response_model=TelemetryResponse,
    summary="Fetch Acoustic Telemetry Time-Series Points",
)
async def get_call_telemetry(
    call_id: str,
    start_ms: int = Query(0, ge=0, description="Start millisecond offset"),
    end_ms: Optional[int] = Query(None, ge=0, description="End millisecond offset"),
    limit: int = Query(2000, ge=1, le=10000, description="Max frames to return"),
) -> TelemetryResponse:
    """Retrieve 100ms acoustic frames (F0 pitch, RMS dBFS, ZCR, Energy) for waveform & pitch visualization."""
    points = await enterprise_service.get_telemetry_points(
        call_id=call_id,
        start_ms=start_ms,
        end_ms=end_ms,
        limit=limit,
    )
    summary_dict = await enterprise_service.get_telemetry_summary(call_id)
    summary = TelemetrySummary(**summary_dict)

    return TelemetryResponse(
        call_id=call_id,
        count=len(points),
        points=points,
        summary=summary,
    )


@router.get(
    "/telemetry/{call_id}/summary",
    response_model=TelemetrySummary,
    summary="Acoustic Telemetry Summary Statistics",
)
async def get_call_telemetry_summary(call_id: str) -> TelemetrySummary:
    """Calculate average pitch (F0), volume (RMS dBFS), and active voicing ratio."""
    summary_dict = await enterprise_service.get_telemetry_summary(call_id)
    return TelemetrySummary(**summary_dict)


@router.post(
    "/telemetry/{call_id}/batch",
    status_code=status.HTTP_201_CREATED,
    summary="Batch Ingest Acoustic Telemetry Points into Cassandra",
)
async def batch_ingest_telemetry(
    call_id: str,
    payload: TelemetryBatchRequest,
) -> Dict[str, Any]:
    """High-throughput batch ingestion of acoustic frames into Cassandra."""
    raw_points = [p.model_dump() for p in payload.points]
    inserted = await enterprise_service.ingest_telemetry_points(call_id, raw_points)
    return {
        "call_id": call_id,
        "inserted_count": inserted,
        "status": "success",
    }


@router.post(
    "/telemetry/{call_id}/generate",
    status_code=status.HTTP_201_CREATED,
    summary="Generate Synthetic Telemetry Points for Call",
)
async def generate_call_telemetry(
    call_id: str,
    payload: Optional[TelemetryGenerateRequest] = None,
) -> Dict[str, Any]:
    """Generate realistic 100ms acoustic telemetry frames for frontend visualization."""
    req = payload or TelemetryGenerateRequest()
    count = await enterprise_service.generate_synthetic_telemetry(
        call_id=call_id,
        duration_ms=req.duration_ms,
        agent_pitch_base=req.agent_pitch_base,
        customer_pitch_base=req.customer_pitch_base,
    )
    return {
        "call_id": call_id,
        "generated_frames": count,
        "status": "success",
    }


# =============================================================================
# 4. Neo4j: Relationship Graph & Churn Risk Network
# =============================================================================

@router.get(
    "/graph",
    response_model=GraphResponse,
    summary="Fetch Enterprise Entity Relationship Graph",
)
async def get_relationship_graph(
    limit: int = Query(100, ge=1, le=500, description="Max graph elements to return"),
) -> GraphResponse:
    """Retrieve Rep <-> Manager <-> Customer <-> Call network for RelationshipGraph.tsx visualizer."""
    data = await enterprise_service.get_relationship_graph(limit=limit)
    return GraphResponse(
        nodes=data.get("nodes", []),
        links=data.get("links", []),
        mode=data.get("mode", "live"),
    )


@router.get(
    "/graph/churn-risk",
    response_model=List[ChurnRiskItem],
    summary="Identify High Churn Risk Customer Clusters",
)
async def get_churn_risk_clusters() -> List[ChurnRiskItem]:
    """Graph query identifying customer nodes with HIGH/MEDIUM churn risk and associated RED calls."""
    data = await enterprise_service.get_churn_risk_graph()
    return [ChurnRiskItem(**item) for item in data]


@router.post(
    "/graph/link-call",
    status_code=status.HTTP_200_OK,
    summary="Connect Call to Sales Rep and Customer in Property Graph",
)
async def link_call_in_graph(payload: LinkCallRequest) -> Dict[str, Any]:
    """Create Call node and establish (:SalesRep)-[:HANDLED]->(:Call)<-[:ASSOCIATED_WITH]-(:Customer)."""
    await enterprise_service.link_call_in_graph(
        rep_id=payload.rep_id,
        customer_id=payload.customer_id,
        call_id=payload.call_id,
        verdict=payload.verdict,
        duration_ms=payload.duration_ms,
        compliance_score=payload.compliance_score,
    )
    return {"status": "linked", "call_id": payload.call_id}


@router.post(
    "/graph/reps",
    status_code=status.HTTP_201_CREATED,
    summary="Register Sales Rep Node in Neo4j",
)
async def create_sales_rep_node(payload: CreateRepRequest) -> Dict[str, Any]:
    """Register Sales Rep node and connect to Manager."""
    return await enterprise_service.create_sales_rep(
        rep_id=payload.rep_id,
        name=payload.name,
        email=payload.email,
        manager_id=payload.manager_id,
    )


@router.post(
    "/graph/customers",
    status_code=status.HTTP_201_CREATED,
    summary="Register Customer Node in Neo4j",
)
async def create_customer_node(payload: CreateCustomerRequest) -> Dict[str, Any]:
    """Register Customer node with churn risk indicator."""
    return await enterprise_service.create_customer(
        customer_id=payload.customer_id,
        name=payload.name,
        company=payload.company,
        churn_risk=payload.churn_risk,
        health_score=payload.health_score,
    )


# =============================================================================
# 5. MongoDB: Utterance Transcripts & Rich LLM Payloads
# =============================================================================

@router.get(
    "/transcripts/{call_id}",
    summary="Fetch Full Utterance Transcript from MongoDB",
)
async def get_transcript_document(call_id: str) -> Dict[str, Any]:
    """Retrieve full transcript document including timestamped utterances."""
    doc = await enterprise_service.get_transcript(call_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transcript document for call '{call_id}' not found.",
        )
    return doc


@router.post(
    "/transcripts/{call_id}",
    status_code=status.HTTP_201_CREATED,
    summary="Store Utterance Transcript in MongoDB and Index in Elasticsearch",
)
async def store_transcript_document(
    call_id: str,
    payload: TranscriptStoreRequest,
) -> Dict[str, Any]:
    """Store transcript in MongoDB and trigger cross-indexing in Elasticsearch."""
    return await enterprise_service.store_transcript(
        call_id=call_id,
        utterances=payload.utterances,
        raw_response=payload.raw_response,
        metadata=payload.metadata,
    )


@router.get(
    "/analysis-payload/{call_id}",
    summary="Fetch Rich LLM Analysis Payload from MongoDB",
)
async def get_analysis_payload_document(call_id: str) -> Dict[str, Any]:
    """Retrieve rich prompt, raw LLM outputs, evidence citations, and action items."""
    doc = await enterprise_service.get_analysis_payload(call_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis payload document for call '{call_id}' not found.",
        )
    return doc


@router.post(
    "/analysis-payload/{call_id}",
    status_code=status.HTTP_201_CREATED,
    summary="Store Rich LLM Analysis Payload in MongoDB",
)
async def store_analysis_payload_document(
    call_id: str,
    payload: AnalysisPayloadStoreRequest,
) -> Dict[str, Any]:
    """Store rich LLM prompt and output payload in MongoDB."""
    return await enterprise_service.store_analysis_payload(
        call_id=call_id,
        prompt=payload.prompt,
        raw_llm_output=payload.raw_llm_output,
        tone_verdict=payload.tone_verdict,
        evidence_items=payload.evidence_items,
        action_items=payload.action_items,
    )


# =============================================================================
# 6. PostgreSQL: Organizations, Users, Master Calls & Audit Records
# =============================================================================

@router.get(
    "/organizations",
    summary="List Tenant Organizations from PostgreSQL",
)
async def list_enterprise_organizations() -> List[Dict[str, Any]]:
    """List tenant organizations."""
    return await enterprise_service.list_organizations()


@router.get(
    "/users",
    summary="List Enterprise Users from PostgreSQL",
)
async def list_enterprise_users(
    org_id: Optional[str] = Query(None, description="Filter by organization ID"),
) -> List[Dict[str, Any]]:
    """List enterprise users with assigned RBAC roles."""
    return await enterprise_service.list_users(org_id=org_id)


@router.get(
    "/calls-master",
    summary="List Master Call Records from PostgreSQL",
)
async def list_enterprise_calls_master(
    rep_id: Optional[str] = Query(None, description="Filter by sales representative ID"),
    limit: int = Query(50, ge=1, le=200),
) -> List[Dict[str, Any]]:
    """List master call records."""
    return await enterprise_service.list_calls_master(rep_id=rep_id, limit=limit)


@router.post(
    "/calls-master/{call_id}",
    status_code=status.HTTP_201_CREATED,
    summary="Record Master Call in PostgreSQL",
)
async def record_enterprise_call_master(
    call_id: str,
    payload: CallMasterRecordRequest,
) -> Dict[str, Any]:
    """Insert or update master call metadata in PostgreSQL."""
    return await enterprise_service.record_call_master(
        call_id=call_id,
        rep_id=payload.rep_id,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        duration_ms=payload.duration_ms,
        verdict=payload.verdict,
        compliance_score=payload.compliance_score,
        org_id=payload.org_id,
    )


@router.get(
    "/audit-logs",
    summary="List Compliance Audit Logs from PostgreSQL",
)
async def list_enterprise_audit_logs(
    call_id: Optional[str] = Query(None, description="Filter by call ID"),
    limit: int = Query(50, ge=1, le=200),
) -> List[Dict[str, Any]]:
    """Query compliance audit trail."""
    return await enterprise_service.list_audit_logs(call_id=call_id, limit=limit)


@router.post(
    "/audit-logs",
    status_code=status.HTTP_201_CREATED,
    summary="Record Compliance Audit Action in PostgreSQL",
)
async def record_enterprise_audit_log(
    payload: AuditRecordRequest,
    current_user: Optional[User] = Depends(lambda: None),
) -> Dict[str, Any]:
    """Append audit trail record and invalidate Redis cached summary."""
    actor_id = current_user.id if current_user else "system-service"
    return await enterprise_service.record_audit_log(
        action=payload.action,
        actor_id=actor_id,
        details=payload.details,
        call_id=payload.call_id,
    )


# =============================================================================
# 7. Redis: Fast Caching of Audit Summaries & Active Session State
# =============================================================================

@router.get(
    "/audit-summary/{call_id}",
    response_model=AuditSummaryResponse,
    summary="High-Speed Cached Audit Summary via Redis",
)
async def get_cached_audit_summary(call_id: str) -> AuditSummaryResponse:
    """Fetch call audit summary from Redis cache (sub-millisecond) or fallback to PostgreSQL."""
    data = await enterprise_service.get_cached_audit_summary(call_id)
    return AuditSummaryResponse(**data)


@router.delete(
    "/audit-summary/{call_id}/cache",
    summary="Invalidate Redis Cached Audit Summary",
)
async def invalidate_audit_summary_cache(call_id: str) -> Dict[str, Any]:
    """Invalidate Redis cache for a call's audit summary."""
    cleared = await enterprise_service.invalidate_audit_cache(call_id)
    return {"call_id": call_id, "cache_cleared": cleared}


@router.get(
    "/session/{session_id}",
    response_model=SessionStateResponse,
    summary="Fetch Active Session State from Redis",
)
async def get_active_session_state(session_id: str) -> SessionStateResponse:
    """Retrieve session state stored in Redis."""
    res = await enterprise_service.get_session_state(session_id)
    return SessionStateResponse(**res)


@router.post(
    "/session/{session_id}",
    response_model=SessionStateResponse,
    summary="Store Active Session State in Redis",
)
async def set_active_session_state(
    session_id: str,
    payload: SessionStateRequest,
) -> SessionStateResponse:
    """Store session state in Redis with automatic TTL expiration."""
    await enterprise_service.set_session_state(
        session_id=session_id,
        data=payload.data,
        ttl_seconds=payload.ttl_seconds,
    )
    return SessionStateResponse(
        session_id=session_id,
        data=payload.data,
        exists=True,
    )
