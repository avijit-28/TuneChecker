"""Enterprise Polyglot Service.

Routes operational data to the appropriate storage layer:
1. PostgreSQL 16: Relational core for users, tenant organizations, call audit records.
2. Redis 7: High-speed caching of call audit summaries and active session state.
3. MongoDB 7: Utterance transcripts, rich LLM prompts, and analysis payloads.
4. Cassandra 4.1 / ScyllaDB: Acoustic telemetry time-series points (F0 pitch, RMS dBFS, ZCR per 100ms).
5. Neo4j 5 Community: Graph queries (Rep -> Managed By -> Manager; Rep -> Handled Call -> Customer; Churn Risk).
6. Elasticsearch 8: High-speed full-text search with keyword highlighting and query latency metrics.
"""

from __future__ import annotations
import asyncio
import datetime
import logging
import math
import random
import time
from typing import Any, Dict, List, Optional, Tuple

from app.db.enterprise.postgres import postgres_client
from app.db.enterprise.redis_client import redis_client
from app.db.enterprise.mongo import mongo_client
from app.db.enterprise.cassandra_client import cassandra_client
from app.db.enterprise.neo4j_client import neo4j_client
from app.db.enterprise.elastic import elastic_client
from app.db.enterprise import get_enterprise_health

logger = logging.getLogger("tunechecker.services.enterprise")


class EnterpriseService:
    """Polyglot backend service routing queries to specialized database engines."""

    def __init__(self) -> None:
        self.pg = postgres_client
        self.redis = redis_client
        self.mongo = mongo_client
        self.cassandra = cassandra_client
        self.neo4j = neo4j_client
        self.elastic = elastic_client

    # =========================================================================
    # 1. Health & System Overview
    # =========================================================================

    async def get_system_health(self) -> Dict[str, Any]:
        """Aggregate health status and response latency from all 6 database backends."""
        return await get_enterprise_health()

    async def get_system_overview(self) -> Dict[str, Any]:
        """Collect overview metrics across all 6 database roles."""
        health = await self.get_system_health()

        # Gather metrics in parallel
        async def _get_pg_metrics():
            orgs = list(self.pg.fallback_store.organizations.values())
            users = await self.pg.list_users()
            calls = await self.pg.list_calls_master(limit=100)
            return {
                "organizations_count": len(orgs),
                "users_count": len(users),
                "calls_master_count": len(calls),
            }

        async def _get_redis_metrics():
            kv_count = len(self.redis.fallback_store._kv) if hasattr(self.redis.fallback_store, "_kv") else 0
            return {"cached_keys_count": kv_count}

        async def _get_mongo_metrics():
            transcripts_col = self.mongo.fallback_store.collections.get("transcripts", {})
            payloads_col = self.mongo.fallback_store.collections.get("analysis_payloads", {})
            return {
                "transcripts_count": len(transcripts_col),
                "analysis_payloads_count": len(payloads_col),
            }

        async def _get_cassandra_metrics():
            partitions = getattr(self.cassandra.fallback_store, "_partitions", {})
            total_points = sum(len(p) for p in partitions.values())
            return {
                "telemetry_call_partitions": len(partitions),
                "telemetry_frames_count": total_points,
            }

        async def _get_neo4j_metrics():
            nodes = getattr(self.neo4j.fallback_store, "nodes", {})
            edges = getattr(self.neo4j.fallback_store, "edges", [])
            return {
                "graph_nodes_count": len(nodes),
                "graph_relationships_count": len(edges),
            }

        async def _get_elastic_metrics():
            docs = getattr(self.elastic.fallback_store, "documents", {})
            return {"indexed_transcripts_count": len(docs)}

        results = await asyncio.gather(
            _get_pg_metrics(),
            _get_redis_metrics(),
            _get_mongo_metrics(),
            _get_cassandra_metrics(),
            _get_neo4j_metrics(),
            _get_elastic_metrics(),
            return_exceptions=True,
        )

        metrics: Dict[str, Any] = {}
        for res in results:
            if isinstance(res, dict):
                metrics.update(res)

        return {
            "databases": health,
            "metrics": metrics,
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }

    # =========================================================================
    # 2. PostgreSQL: Organizations, Users, Master Calls & Audit
    # =========================================================================

    async def list_organizations(self) -> List[Dict[str, Any]]:
        """List tenant organizations from PostgreSQL."""
        if self.pg.is_connected and self.pg.pool:
            async with self.pg.pool.acquire() as conn:
                rows = await conn.fetch("SELECT * FROM enterprise_organizations")
                return [dict(r) for r in rows]
        return list(self.pg.fallback_store.organizations.values())

    async def list_users(self, org_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """List enterprise users with RBAC roles."""
        return await self.pg.list_users(org_id=org_id)

    async def get_user_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        """Find user by ID."""
        return await self.pg.get_user_by_id(user_id)

    async def record_audit_log(
        self,
        action: str,
        actor_id: Optional[str],
        details: Optional[Dict[str, Any]] = None,
        call_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Log compliance action in PostgreSQL and invalidate Redis cache for call."""
        audit_entry = await self.pg.record_audit(
            action=action,
            actor_id=actor_id,
            details=details,
            call_id=call_id,
        )
        # Invalidate cached audit summary in Redis if call_id is specified
        if call_id:
            await self.redis.delete(f"audit:summary:{call_id}")
        return audit_entry

    async def list_audit_logs(
        self, call_id: Optional[str] = None, limit: int = 50
    ) -> List[Dict[str, Any]]:
        """Query audit logs ordered by time descending."""
        return await self.pg.list_audit_logs(call_id=call_id, limit=limit)

    async def record_call_master(
        self,
        call_id: str,
        rep_id: str,
        customer_name: str,
        customer_phone: str,
        duration_ms: int,
        verdict: str,
        compliance_score: float,
        org_id: str = "org-default",
    ) -> Dict[str, Any]:
        """Record master call metadata into PostgreSQL."""
        return await self.pg.record_call_master(
            call_id=call_id,
            rep_id=rep_id,
            customer_name=customer_name,
            customer_phone=customer_phone,
            duration_ms=duration_ms,
            verdict=verdict,
            compliance_score=compliance_score,
            org_id=org_id,
        )

    async def list_calls_master(
        self, rep_id: Optional[str] = None, limit: int = 50
    ) -> List[Dict[str, Any]]:
        """List master calls."""
        return await self.pg.list_calls_master(rep_id=rep_id, limit=limit)

    # =========================================================================
    # 3. Redis: High-Speed Caching & Active Session State
    # =========================================================================

    async def get_cached_audit_summary(self, call_id: str) -> Dict[str, Any]:
        """Fetch audit summary from Redis cache; if cache miss, query Postgres and cache."""
        cache_key = f"audit:summary:{call_id}"
        cached = await self.redis.get_json(cache_key)
        if cached:
            cached["cached"] = True
            return cached

        # Cache miss: assemble from Postgres
        logs = await self.pg.list_audit_logs(call_id=call_id, limit=20)
        master_list = await self.pg.list_calls_master(limit=100)
        master_rec = next((c for c in master_list if c["id"] == call_id), None)

        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        summary = {
            "call_id": call_id,
            "cached": False,
            "audit_count": len(logs),
            "master_record": master_rec,
            "recent_audits": logs,
            "cached_at": now_iso,
        }

        # Cache in Redis with 300s TTL
        await self.redis.set_json(cache_key, summary, ex=300)
        return summary

    async def invalidate_audit_cache(self, call_id: str) -> bool:
        """Clear cached audit summary for a call."""
        res = await self.redis.delete(f"audit:summary:{call_id}")
        return res > 0

    async def get_session_state(self, session_id: str) -> Dict[str, Any]:
        """Fetch active user/analyst session state from Redis."""
        key = f"session:{session_id}"
        data = await self.redis.get_json(key)
        return {
            "session_id": session_id,
            "data": data or {},
            "exists": data is not None,
        }

    async def set_session_state(
        self, session_id: str, data: Dict[str, Any], ttl_seconds: int = 3600
    ) -> bool:
        """Store active session state with automatic TTL expiration."""
        key = f"session:{session_id}"
        return await self.redis.set_json(key, data, ex=ttl_seconds)

    # =========================================================================
    # 4. MongoDB: Transcripts & Rich LLM Analysis Payloads
    # =========================================================================

    async def store_transcript(
        self,
        call_id: str,
        utterances: List[Dict[str, Any]],
        raw_response: Optional[Dict[str, Any]] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Store full transcript document in MongoDB and index in Elasticsearch."""
        doc = await self.mongo.store_transcript(
            call_id=call_id,
            utterances=utterances,
            raw_response=raw_response,
            metadata=metadata,
        )

        # Cross-index in Elasticsearch for lightning search
        try:
            await self.elastic.index_transcript(
                call_id=call_id,
                utterances=utterances,
                metadata=metadata,
            )
        except Exception as exc:
            logger.warning("Elasticsearch auto-indexing failed: %s", exc)

        return doc

    async def get_transcript(self, call_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve full utterance transcript from MongoDB."""
        return await self.mongo.get_transcript(call_id)

    async def store_analysis_payload(
        self,
        call_id: str,
        prompt: str,
        raw_llm_output: str,
        tone_verdict: str,
        evidence_items: List[Dict[str, Any]],
        action_items: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """Store rich LLM prompts, reasoning outputs, and evidence items in MongoDB."""
        return await self.mongo.store_analysis_payload(
            call_id=call_id,
            prompt=prompt,
            raw_llm_output=raw_llm_output,
            tone_verdict=tone_verdict,
            evidence_items=evidence_items,
            action_items=action_items,
        )

    async def get_analysis_payload(self, call_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve rich analysis document from MongoDB."""
        return await self.mongo.get_analysis_payload(call_id)

    # =========================================================================
    # 5. Cassandra: Acoustic Telemetry Time-Series Points (100ms interval)
    # =========================================================================

    async def ingest_telemetry_points(
        self, call_id: str, points: List[Dict[str, Any]]
    ) -> int:
        """Batch ingest high-frequency acoustic telemetry into Cassandra."""
        return await self.cassandra.insert_telemetry_batch(call_id, points)

    async def get_telemetry_points(
        self,
        call_id: str,
        start_ms: int = 0,
        end_ms: Optional[int] = None,
        limit: int = 2000,
    ) -> List[Dict[str, Any]]:
        """Fetch acoustic frames (F0 pitch, RMS dBFS, ZCR per 100ms) for waveform visualization."""
        points = await self.cassandra.get_telemetry(call_id, start_ms, end_ms, limit)
        if not points:
            # If no points yet exist for this call, generate realistic synthetic telemetry
            # so the frontend TelemetryView can render immediately!
            await self.generate_synthetic_telemetry(call_id)
            points = await self.cassandra.get_telemetry(call_id, start_ms, end_ms, limit)
        return points

    async def get_telemetry_summary(self, call_id: str) -> Dict[str, Any]:
        """Calculate acoustic summary (voicing ratio, pitch range, volume)."""
        return await self.cassandra.get_telemetry_summary(call_id)

    async def generate_synthetic_telemetry(
        self,
        call_id: str,
        duration_ms: int = 120000,
        agent_pitch_base: float = 175.0,
        customer_pitch_base: float = 210.0,
    ) -> int:
        """Generate high-fidelity acoustic telemetry frames (100ms interval) for visualization."""
        points: List[Dict[str, Any]] = []
        step_ms = 100
        num_frames = duration_ms // step_ms

        for i in range(num_frames):
            offset_ms = i * step_ms
            # Alternate turns every ~15 seconds with brief pauses
            cycle_pos = (offset_ms % 30000)
            if cycle_pos < 13000:
                speaker = "agent"
                is_active = (i % 8 != 0)  # brief pauses
                base_f0 = agent_pitch_base
            elif cycle_pos < 15000:
                speaker = "silence"
                is_active = False
                base_f0 = 0.0
            elif cycle_pos < 28000:
                speaker = "customer"
                is_active = (i % 7 != 0)
                base_f0 = customer_pitch_base
            else:
                speaker = "silence"
                is_active = False
                base_f0 = 0.0

            if is_active:
                # Add natural pitch inflection and vibrato
                f0 = base_f0 + 15.0 * math.sin(i * 0.25) + random.uniform(-4.0, 4.0)
                rms = -24.0 + 4.0 * math.cos(i * 0.15) + random.uniform(-2.0, 2.0)
                zcr = 0.07 + 0.02 * math.sin(i * 0.3) + random.uniform(-0.01, 0.01)
                energy = max(0.01, round(math.exp(rms / 20.0), 4))
            else:
                f0 = 0.0
                rms = -58.0 + random.uniform(-3.0, 1.0)
                zcr = 0.02 + random.uniform(0.0, 0.01)
                energy = 0.001

            points.append({
                "offset_ms": offset_ms,
                "speaker": speaker,
                "f0_hz": round(max(0.0, f0), 2),
                "rms_dbfs": round(rms, 2),
                "zcr": round(max(0.0, zcr), 4),
                "energy": round(energy, 4),
            })

        return await self.cassandra.insert_telemetry_batch(call_id, points)

    # =========================================================================
    # 6. Neo4j: Relationship Graph & Churn Risk Analytics
    # =========================================================================

    async def get_relationship_graph(self, limit: int = 100) -> Dict[str, Any]:
        """Fetch nodes and edges for visual graph explorer (RelationshipGraph.tsx)."""
        return await self.neo4j.get_full_graph(limit=limit)

    async def get_churn_risk_graph(self) -> List[Dict[str, Any]]:
        """Identify high-churn-risk customer clusters with RED call records."""
        return await self.neo4j.get_churn_risk_graph()

    async def create_sales_rep(
        self, rep_id: str, name: str, email: str, manager_id: Optional[str] = "mgr-01"
    ) -> Dict[str, Any]:
        """Register Sales Rep node in Neo4j hierarchy."""
        return await self.neo4j.create_rep(rep_id, name, email, manager_id)

    async def create_customer(
        self,
        customer_id: str,
        name: str,
        company: str,
        churn_risk: str = "LOW",
        health_score: int = 80,
    ) -> Dict[str, Any]:
        """Register Customer node in Neo4j."""
        return await self.neo4j.create_customer(customer_id, name, company, churn_risk, health_score)

    async def link_call_in_graph(
        self,
        rep_id: str,
        customer_id: str,
        call_id: str,
        verdict: str = "GREEN",
        duration_ms: int = 180000,
        compliance_score: float = 0.9,
    ) -> None:
        """Connect Rep -> Handled Call -> Customer in property graph."""
        await self.neo4j.link_call(
            rep_id=rep_id,
            customer_id=customer_id,
            call_id=call_id,
            verdict=verdict,
            duration_ms=duration_ms,
            compliance_score=compliance_score,
        )

    # =========================================================================
    # 7. Elasticsearch: Lightning Full-Text Transcript Search
    # =========================================================================

    async def search_transcripts(
        self,
        query: str,
        filters: Optional[Dict[str, Any]] = None,
        limit: int = 20,
    ) -> Dict[str, Any]:
        """Execute high-speed search across indexed call transcripts with keyword highlighting."""
        res = await self.elastic.search_transcripts(
            query=query,
            filters=filters,
            limit=limit,
        )
        res["query"] = query
        return res


# Global singleton instance
enterprise_service = EnterpriseService()
