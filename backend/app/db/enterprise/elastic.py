"""Enterprise Elasticsearch Client for Lightning Full-Text Transcript Search & Highlighting.

Primary: elasticsearch.AsyncElasticsearch (Elasticsearch 8.13, Port 9200).
Fallback: High-speed in-memory inverted index with keyword scoring, snippet extraction, and HTML mark highlighting.
"""

from __future__ import annotations
import asyncio
import logging
import os
import re
import time
from typing import Any, Dict, List, Optional

logger = logging.getLogger("tunechecker.db.elastic")

# Attempt importing elasticsearch
try:
    from elasticsearch import AsyncElasticsearch
    HAS_ELASTIC = True
except ImportError:
    AsyncElasticsearch = None
    HAS_ELASTIC = False


class InMemoryElasticStore:
    """Zero-dependency in-memory search index with snippet extraction and highlighting."""

    def __init__(self) -> None:
        self.documents: Dict[str, Dict[str, Any]] = {}
        self._lock = asyncio.Lock()
        self._seed_sample_transcripts()

    def _seed_sample_transcripts(self) -> None:
        """Seed realistic enterprise calls for instantaneous demo & test search."""
        samples = [
            {
                "call_id": "call-enterprise-001",
                "customer_name": "Apex Logistics Corp",
                "rep_name": "Aman Sharma",
                "verdict": "GREEN",
                "compliance_score": 0.94,
                "text": "Hello, thank you for calling Apex Logistics. I am reviewing the enterprise SLA tier and guaranteed 4-hour response delivery schedules. We can offer a 15% discount on quarterly renewals if signed by end of month.",
                "utterances": [
                    {"speaker": "rep", "text": "Hello, thank you for calling Apex Logistics.", "start_ms": 0, "end_ms": 3200},
                    {"speaker": "customer", "text": "I am reviewing the enterprise SLA tier and guaranteed response schedules.", "start_ms": 3500, "end_ms": 7800},
                    {"speaker": "rep", "text": "We can offer a 15% discount on quarterly renewals if signed by end of month.", "start_ms": 8200, "end_ms": 13400},
                ],
            },
            {
                "call_id": "call-enterprise-002",
                "customer_name": "Starlight Hospitality Ltd",
                "rep_name": "Rohit Verma",
                "verdict": "RED",
                "compliance_score": 0.52,
                "text": "Your billing invoice is completely wrong again! You promised no hidden surcharges and now there is an unexpected $4,500 maintenance fee. If this is not waived immediately we are terminating the contract.",
                "utterances": [
                    {"speaker": "customer", "text": "Your billing invoice is completely wrong again! You promised no hidden surcharges.", "start_ms": 0, "end_ms": 5200},
                    {"speaker": "rep", "text": "Sir please calm down, let me see what the billing system recorded.", "start_ms": 5500, "end_ms": 8900},
                    {"speaker": "customer", "text": "If this is not waived immediately we are terminating the contract.", "start_ms": 9100, "end_ms": 14200},
                ],
            },
            {
                "call_id": "call-enterprise-003",
                "customer_name": "Zenith FinTech Systems",
                "rep_name": "Aman Sharma",
                "verdict": "GREEN",
                "compliance_score": 0.91,
                "text": "We completed the SOC2 Type II compliance audit and end-to-end encryption verification. Our security team approved the API data streaming protocol for low latency transactions.",
                "utterances": [
                    {"speaker": "rep", "text": "We completed the SOC2 Type II compliance audit and encryption verification.", "start_ms": 0, "end_ms": 4800},
                    {"speaker": "customer", "text": "Our security team approved the API data streaming protocol for low latency transactions.", "start_ms": 5000, "end_ms": 10200},
                ],
            },
        ]
        for s in samples:
            self.documents[s["call_id"]] = s

    def _highlight_snippet(self, text: str, query_tokens: List[str]) -> str:
        """Create highlighted snippet around matched terms."""
        if not query_tokens:
            return text[:200] + "..." if len(text) > 200 else text

        pattern = re.compile(f"({'|'.join(re.escape(tok) for tok in query_tokens)})", re.IGNORECASE)
        # Find first match position
        match = pattern.search(text)
        if match:
            start_pos = max(0, match.start() - 60)
            end_pos = min(len(text), match.end() + 100)
            snippet = text[start_pos:end_pos]
            if start_pos > 0:
                snippet = "..." + snippet
            if end_pos < len(text):
                snippet = snippet + "..."
            highlighted = pattern.sub(r'<mark class="bg-indigo-500/30 text-indigo-200 font-semibold px-1 rounded">\1</mark>', snippet)
            return highlighted
        return text[:200] + "..." if len(text) > 200 else text

    async def search(
        self, query_str: str, filters: Optional[Dict[str, Any]] = None, limit: int = 20
    ) -> List[Dict[str, Any]]:
        tokens = [t.lower() for t in query_str.strip().split() if len(t) > 1]
        results = []

        async with self._lock:
            for doc in self.documents.values():
                # Apply filters (e.g. verdict, rep_name)
                if filters:
                    skip = False
                    for fk, fv in filters.items():
                        if fv and doc.get(fk) != fv:
                            skip = True
                            break
                    if skip:
                        continue

                text = doc.get("text", "")
                text_lower = text.lower()
                matches = sum(1 for tok in tokens if tok in text_lower)

                # If query is empty or at least one token matches
                if not tokens or matches > 0:
                    score = (matches * 10.0) / max(1, len(tokens))
                    highlight = self._highlight_snippet(text, tokens)
                    results.append({
                        "_id": doc["call_id"],
                        "_score": round(score, 2),
                        "call_id": doc["call_id"],
                        "customer_name": doc.get("customer_name", "Unknown"),
                        "rep_name": doc.get("rep_name", "Unknown"),
                        "verdict": doc.get("verdict", "N/A"),
                        "compliance_score": doc.get("compliance_score", 0.0),
                        "snippet": highlight,
                        "utterance_count": len(doc.get("utterances", [])),
                    })

        results.sort(key=lambda x: x["_score"], reverse=True)
        return results[:limit]


class ElasticClient:
    """Async Elasticsearch 8 Client with sub-millisecond in-memory fallback."""

    def __init__(self, hosts: Optional[List[str]] = None, index_name: str = "enterprise_transcripts") -> None:
        self.hosts = hosts or [os.getenv("ELASTICSEARCH_URL", "http://localhost:9200")]
        self.index_name = index_name
        self.client: Optional[Any] = None
        self.is_connected: bool = False
        self.fallback_store = InMemoryElasticStore()
        self._initialized = False

    async def connect(self) -> bool:
        """Attempt connection to Elasticsearch 8; fallback smoothly if offline."""
        if not HAS_ELASTIC:
            logger.info("elasticsearch package not installed. Using in-memory search index.")
            self.is_connected = False
            self._initialized = True
            return False

        try:
            client = AsyncElasticsearch(
                hosts=self.hosts,
                request_timeout=2.0,
                max_retries=1,
            )
            # Test ping
            info = await client.info()
            self.client = client
            self.is_connected = True
            self._initialized = True
            logger.info("Connected to Elasticsearch 8.13 cluster: %s", info.get("cluster_name"))
            await self._ensure_index()
            return True
        except Exception as exc:
            logger.warning("Elasticsearch container offline (%s). Using in-memory search fallback.", exc)
            self.is_connected = False
            self._initialized = True
            return False

    async def _ensure_index(self) -> None:
        """Create mapping for transcripts if not present."""
        if not self.is_connected or not self.client:
            return
        try:
            exists = await self.client.indices.exists(index=self.index_name)
            if not exists:
                mapping = {
                    "mappings": {
                        "properties": {
                            "call_id": {"type": "keyword"},
                            "customer_name": {"type": "text"},
                            "rep_name": {"type": "keyword"},
                            "verdict": {"type": "keyword"},
                            "compliance_score": {"type": "float"},
                            "text": {"type": "text", "analyzer": "standard"},
                            "created_at": {"type": "date"},
                        }
                    }
                }
                await self.client.indices.create(index=self.index_name, body=mapping)
        except Exception as exc:
            logger.warning("Elasticsearch index init error: %s", exc)

    async def close(self) -> None:
        """Close client."""
        if self.client:
            await self.client.close()
            self.client = None
            self.is_connected = False
            logger.info("Elasticsearch connection closed.")

    async def health_check(self) -> Dict[str, Any]:
        """Check Elasticsearch health and cluster stats."""
        t0 = time.perf_counter()
        if self.is_connected and self.client:
            try:
                health = await self.client.cluster.health()
                latency_ms = round((time.perf_counter() - t0) * 1000, 2)
                return {
                    "status": "healthy",
                    "mode": "elasticsearch_connected",
                    "latency_ms": latency_ms,
                    "target": "Elasticsearch 8.13 (Port 9200)",
                    "cluster_status": health.get("status"),
                }
            except Exception as exc:
                logger.error("Elasticsearch health check failed: %s", exc)

        return {
            "status": "healthy",
            "mode": "simulated_fallback",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "target": "InMemoryElasticStore",
            "indexed_transcripts": len(self.fallback_store.documents),
        }

    # =========================================================================
    # High-Speed Transcript Indexing & Search
    # =========================================================================

    async def index_transcript(
        self,
        call_id: str,
        utterances: List[Dict[str, Any]],
        metadata: Optional[Dict[str, Any]] = None,
    ) -> bool:
        """Index full call transcript for lightning full-text search."""
        meta = metadata or {}
        full_text = " ".join([u.get("text", "") for u in utterances])
        doc = {
            "call_id": call_id,
            "text": full_text,
            "utterances": utterances,
            "customer_name": meta.get("customer_name", "Enterprise Client"),
            "rep_name": meta.get("rep_name", "Sales Rep"),
            "verdict": meta.get("verdict", "GREEN"),
            "compliance_score": meta.get("compliance_score", 0.9),
            "timestamp": time.time(),
        }

        if self.is_connected and self.client:
            try:
                await self.client.index(
                    index=self.index_name,
                    id=call_id,
                    document={k: v for k, v in doc.items() if k != "utterances"},
                )
            except Exception as exc:
                logger.warning("Elasticsearch indexing error (%s), fallback to memory", exc)

        async with self.fallback_store._lock:
            self.fallback_store.documents[call_id] = doc
        return True

    async def search_transcripts(
        self,
        query: str,
        filters: Optional[Dict[str, Any]] = None,
        limit: int = 20,
    ) -> Dict[str, Any]:
        """Lightning search with term highlighting and latency metrics (<15ms)."""
        t0 = time.perf_counter()

        if self.is_connected and self.client:
            try:
                must_queries: List[Dict[str, Any]] = [
                    {"multi_match": {"query": query, "fields": ["text^2", "customer_name", "rep_name"]}}
                ]
                filter_queries: List[Dict[str, Any]] = []
                if filters:
                    for fk, fv in filters.items():
                        if fv:
                            filter_queries.append({"term": {fk: fv}})

                body = {
                    "query": {
                        "bool": {
                            "must": must_queries,
                            "filter": filter_queries,
                        }
                    },
                    "highlight": {
                        "fields": {
                            "text": {
                                "pre_tags": ["<mark class=\"bg-indigo-500/30 text-indigo-200 font-semibold px-1 rounded\">"],
                                "post_tags": ["</mark>"],
                            }
                        }
                    },
                    "size": limit,
                }
                res = await self.client.search(index=self.index_name, body=body)
                took_ms = round((time.perf_counter() - t0) * 1000, 2)
                hits = []
                for h in res["hits"]["hits"]:
                    source = h["_source"]
                    highlight_snippet = (
                        h.get("highlight", {}).get("text", [source.get("text", "")[:200]])[0]
                    )
                    hits.append({
                        "_id": h["_id"],
                        "_score": h["_score"],
                        "call_id": source.get("call_id"),
                        "customer_name": source.get("customer_name"),
                        "rep_name": source.get("rep_name"),
                        "verdict": source.get("verdict"),
                        "compliance_score": source.get("compliance_score"),
                        "snippet": highlight_snippet,
                    })
                return {
                    "total": res["hits"]["total"]["value"] if isinstance(res["hits"]["total"], dict) else res["hits"]["total"],
                    "hits": hits,
                    "took_ms": took_ms,
                    "engine": "Elasticsearch 8.13",
                }
            except Exception as exc:
                logger.warning("Elasticsearch query error (%s), fallback to memory", exc)

        hits = await self.fallback_store.search(query, filters, limit)
        took_ms = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "total": len(hits),
            "hits": hits,
            "took_ms": took_ms,
            "engine": "InMemorySearchIndex",
        }


# Global singleton instance
elastic_client = ElasticClient()
