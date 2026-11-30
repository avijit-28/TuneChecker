"""Enterprise Polyglot Database Schemas.

Pydantic models for:
- PostgreSQL (Users, Orgs, Master Call Audits)
- Redis (Session state, Cached Audit Summaries)
- MongoDB (Utterance Transcripts, Rich Analysis Payloads)
- Cassandra (Acoustic Telemetry Time-Series)
- Neo4j (Entity Relationship Graph, Churn Risk)
- Elasticsearch (Lightning Full-Text Search with Highlighting)
"""

from __future__ import annotations
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


# =============================================================================
# Elasticsearch Full-Text Search
# =============================================================================

class SearchHit(BaseModel):
    call_id: str
    customer_name: Optional[str] = "Unknown"
    rep_name: Optional[str] = "Unknown"
    verdict: Optional[str] = "N/A"
    compliance_score: Optional[float] = 0.0
    snippet: str
    utterance_count: Optional[int] = 0
    score: Optional[float] = Field(default=1.0, alias="_score")


class SearchResponse(BaseModel):
    query: str
    total: int
    hits: List[Dict[str, Any]]
    took_ms: float
    engine: str


# =============================================================================
# Cassandra Acoustic Telemetry Time-Series
# =============================================================================

class TelemetryPoint(BaseModel):
    call_id: Optional[str] = None
    offset_ms: int
    speaker: str = "agent"
    f0_hz: float = 0.0
    rms_dbfs: float = -60.0
    zcr: float = 0.0
    energy: float = 0.0


class TelemetryBatchRequest(BaseModel):
    points: List[TelemetryPoint]


class TelemetrySummary(BaseModel):
    call_id: str
    total_frames: int
    voiced_frames: int
    speech_active_ratio: float
    avg_f0_hz: float
    min_f0_hz: float
    max_f0_hz: float
    avg_rms_dbfs: float


class TelemetryResponse(BaseModel):
    call_id: str
    count: int
    points: List[Dict[str, Any]]
    summary: Optional[TelemetrySummary] = None


class TelemetryGenerateRequest(BaseModel):
    duration_ms: int = 180000
    agent_pitch_base: float = 180.0
    customer_pitch_base: float = 210.0


# =============================================================================
# Neo4j Entity Relationship Graph & Churn Risk
# =============================================================================

class GraphNode(BaseModel):
    id: str
    label: str
    name: Optional[str] = None
    email: Optional[str] = None
    company: Optional[str] = None
    churn_risk: Optional[str] = None
    health_score: Optional[int] = None
    verdict: Optional[str] = None
    compliance_score: Optional[float] = None
    duration_ms: Optional[int] = None


class GraphLink(BaseModel):
    source: str
    target: str
    type: str
    call_count: Optional[int] = None


class GraphResponse(BaseModel):
    nodes: List[Dict[str, Any]]
    links: List[Dict[str, Any]]
    mode: str


class ChurnRiskItem(BaseModel):
    customer: Dict[str, Any]
    associated_call_ids: List[str]
    risk_factor: str


class LinkCallRequest(BaseModel):
    rep_id: str
    customer_id: str
    call_id: str
    verdict: str = "GREEN"
    duration_ms: int = 180000
    compliance_score: float = 0.9


class CreateRepRequest(BaseModel):
    rep_id: str
    name: str
    email: str
    manager_id: Optional[str] = "mgr-01"


class CreateCustomerRequest(BaseModel):
    customer_id: str
    name: str
    company: str
    churn_risk: str = "LOW"
    health_score: int = 80


# =============================================================================
# MongoDB Transcripts & Rich LLM Payloads
# =============================================================================

class UtteranceItem(BaseModel):
    speaker: str
    text: str
    start_ms: Optional[int] = None
    end_ms: Optional[int] = None


class TranscriptStoreRequest(BaseModel):
    utterances: List[Dict[str, Any]]
    raw_response: Optional[Dict[str, Any]] = None
    metadata: Optional[Dict[str, Any]] = None


class AnalysisPayloadStoreRequest(BaseModel):
    prompt: str
    raw_llm_output: str
    tone_verdict: str
    evidence_items: List[Dict[str, Any]]
    action_items: Optional[List[Dict[str, Any]]] = None


# =============================================================================
# PostgreSQL Organizations, Calls Master & Audits
# =============================================================================

class OrganizationItem(BaseModel):
    id: str
    name: str
    slug: str
    created_at: Optional[str] = None


class AuditRecordRequest(BaseModel):
    action: str
    details: Optional[Dict[str, Any]] = None
    call_id: Optional[str] = None


class CallMasterRecordRequest(BaseModel):
    rep_id: str
    customer_name: str
    customer_phone: str
    duration_ms: int
    verdict: str
    compliance_score: float
    org_id: str = "org-default"


class AuditSummaryResponse(BaseModel):
    call_id: str
    cached: bool
    audit_count: int
    master_record: Optional[Dict[str, Any]] = None
    recent_audits: List[Dict[str, Any]]
    cached_at: Optional[str] = None


# =============================================================================
# Redis Active Sessions
# =============================================================================

class SessionStateRequest(BaseModel):
    data: Dict[str, Any]
    ttl_seconds: int = 3600


class SessionStateResponse(BaseModel):
    session_id: str
    data: Dict[str, Any]
    exists: bool


# =============================================================================
# System Overview & Health
# =============================================================================

class EnterpriseHealthResponse(BaseModel):
    status: str
    databases: Dict[str, Any]


class EnterpriseOverviewResponse(BaseModel):
    databases: Dict[str, Any]
    metrics: Dict[str, Any]
    timestamp: str
