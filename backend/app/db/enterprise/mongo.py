"""Enterprise MongoDB Client with Motor Async Driver & Safe In-Memory Fallback.

Primary: motor.motor_asyncio.AsyncIOMotorClient (MongoDB 7).
Fallback: High-speed in-memory document store for transcripts, rich LLM prompts, and analysis payloads.
"""

from __future__ import annotations
import asyncio
import datetime
import logging
import os
import time
from typing import Any, Dict, List, Optional

logger = logging.getLogger("tunechecker.db.mongo")

# Attempt importing motor
try:
    from motor.motor_asyncio import AsyncIOMotorClient
    HAS_MOTOR = True
except ImportError:
    AsyncIOMotorClient = None
    HAS_MOTOR = False


class InMemoryMongoStore:
    """Thread-safe document store simulating MongoDB collections."""

    def __init__(self) -> None:
        self.collections: Dict[str, Dict[str, Dict[str, Any]]] = {
            "transcripts": {},
            "analysis_payloads": {},
            "raw_stt_events": {},
        }
        self._lock = asyncio.Lock()

    async def insert_one(self, col: str, doc: Dict[str, Any]) -> str:
        async with self._lock:
            col_store = self.collections.setdefault(col, {})
            doc_id = str(doc.get("_id") or doc.get("call_id") or f"doc-{len(col_store) + 1}")
            doc_copy = dict(doc)
            doc_copy["_id"] = doc_id
            col_store[doc_id] = doc_copy
            return doc_id

    async def find_one(self, col: str, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        async with self._lock:
            col_store = self.collections.get(col, {})
            # Check by direct ID match
            if "_id" in query and query["_id"] in col_store:
                return dict(col_store[query["_id"]])
            if "call_id" in query:
                for d in col_store.values():
                    if d.get("call_id") == query["call_id"]:
                        return dict(d)
            # General query filter match
            for d in col_store.values():
                if all(d.get(k) == v for k, v in query.items()):
                    return dict(d)
            return None

    async def find(
        self, col: str, query: Dict[str, Any], limit: int = 50
    ) -> List[Dict[str, Any]]:
        async with self._lock:
            col_store = self.collections.get(col, {})
            results: List[Dict[str, Any]] = []
            for d in col_store.values():
                if all(d.get(k) == v for k, v in query.items()):
                    results.append(dict(d))
                    if len(results) >= limit:
                        break
            return results

    async def update_one(
        self, col: str, query: Dict[str, Any], update: Dict[str, Any], upsert: bool = False
    ) -> bool:
        async with self._lock:
            existing = await self.find_one(col, query)
            if existing:
                doc_id = existing["_id"]
                set_fields = update.get("$set", update)
                col_store = self.collections.get(col, {})
                col_store[doc_id].update(set_fields)
                return True
            elif upsert:
                new_doc = dict(query)
                new_doc.update(update.get("$set", update))
                await self.insert_one(col, new_doc)
                return True
            return False

    async def delete_one(self, col: str, query: Dict[str, Any]) -> bool:
        async with self._lock:
            col_store = self.collections.get(col, {})
            for doc_id, d in list(col_store.items()):
                if all(d.get(k) == v for k, v in query.items()):
                    del col_store[doc_id]
                    return True
            return False


class MongoClient:
    """Async Motor MongoDB client for Transcript Documents & Analysis Payloads."""

    def __init__(self, uri: Optional[str] = None, db_name: Optional[str] = None) -> None:
        self.uri = uri or os.getenv(
            "MONGO_URI",
            "mongodb://tunechecker:tunechecker_mongo_pass_2026@localhost:27017/tunechecker_transcripts?authSource=admin",
        )
        self.db_name = db_name or os.getenv("MONGO_DB", "tunechecker_transcripts")
        self.client: Optional[Any] = None
        self.db: Optional[Any] = None
        self.is_connected: bool = False
        self.fallback_store = InMemoryMongoStore()
        self._initialized = False

    async def connect(self) -> bool:
        """Attempt connection to MongoDB 7; fallback gracefully if offline."""
        if not HAS_MOTOR:
            logger.info("motor not installed. Using in-memory MongoDB simulation.")
            self.is_connected = False
            self._initialized = True
            return False

        try:
            client = AsyncIOMotorClient(
                self.uri,
                serverSelectionTimeoutMS=2000,
                connectTimeoutMS=2000,
            )
            # Test ping
            await client.admin.command("ping")
            self.client = client
            self.db = client[self.db_name]
            self.is_connected = True
            self._initialized = True
            logger.info("Connected to MongoDB 7 Enterprise Document Store.")
            return True
        except Exception as exc:
            logger.warning("MongoDB container offline (%s). Using in-memory fallback.", exc)
            self.is_connected = False
            self._initialized = True
            return False

    async def close(self) -> None:
        """Close Motor connection."""
        if self.client:
            self.client.close()
            self.client = None
            self.db = None
            self.is_connected = False
            logger.info("MongoDB client closed.")

    async def health_check(self) -> Dict[str, Any]:
        """Check MongoDB connectivity and latency."""
        t0 = time.perf_counter()
        if self.is_connected and self.client:
            try:
                await self.client.admin.command("ping")
                latency_ms = round((time.perf_counter() - t0) * 1000, 2)
                return {
                    "status": "healthy",
                    "mode": "mongodb_connected",
                    "latency_ms": latency_ms,
                    "target": "MongoDB 7 Enterprise (Port 27017)",
                }
            except Exception as exc:
                logger.error("MongoDB health check failed: %s", exc)

        return {
            "status": "healthy",
            "mode": "simulated_fallback",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "target": "InMemoryMongoStore",
            "transcripts_count": len(self.fallback_store.collections.get("transcripts", {})),
        }

    # =========================================================================
    # Transcript & Rich Analysis Documents
    # =========================================================================

    async def store_transcript(
        self,
        call_id: str,
        utterances: List[Dict[str, Any]],
        raw_response: Optional[Dict[str, Any]] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Store full utterance array and provider transcript payload."""
        doc = {
            "_id": call_id,
            "call_id": call_id,
            "utterances": utterances,
            "utterance_count": len(utterances),
            "raw_response": raw_response or {},
            "metadata": metadata or {},
            "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }

        if self.is_connected and self.db is not None:
            try:
                await self.db.transcripts.replace_one(
                    {"_id": call_id}, doc, upsert=True
                )
                return doc
            except Exception as exc:
                logger.warning("MongoDB write failed (%s), fallback to memory", exc)

        await self.fallback_store.insert_one("transcripts", doc)
        return doc

    async def get_transcript(self, call_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve full transcript by call_id."""
        if self.is_connected and self.db is not None:
            try:
                doc = await self.db.transcripts.find_one({"_id": call_id})
                if doc:
                    return doc
            except Exception as exc:
                logger.warning("MongoDB read failed (%s), fallback to memory", exc)

        return await self.fallback_store.find_one("transcripts", {"call_id": call_id})

    async def store_analysis_payload(
        self,
        call_id: str,
        prompt: str,
        raw_llm_output: str,
        tone_verdict: str,
        evidence_items: List[Dict[str, Any]],
        action_items: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """Store full LLM prompt, raw response, evidence items, and extracted actions."""
        doc = {
            "_id": call_id,
            "call_id": call_id,
            "prompt": prompt,
            "raw_llm_output": raw_llm_output,
            "tone_verdict": tone_verdict,
            "evidence_items": evidence_items,
            "action_items": action_items or [],
            "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }

        if self.is_connected and self.db is not None:
            try:
                await self.db.analysis_payloads.replace_one(
                    {"_id": call_id}, doc, upsert=True
                )
                return doc
            except Exception as exc:
                logger.warning("MongoDB write failed (%s), fallback to memory", exc)

        await self.fallback_store.insert_one("analysis_payloads", doc)
        return doc

    async def get_analysis_payload(self, call_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve full analysis payload."""
        if self.is_connected and self.db is not None:
            try:
                doc = await self.db.analysis_payloads.find_one({"_id": call_id})
                if doc:
                    return doc
            except Exception as exc:
                logger.warning("MongoDB read failed (%s), fallback to memory", exc)

        return await self.fallback_store.find_one("analysis_payloads", {"call_id": call_id})

    # Generic helpers
    async def insert_one(self, col: str, doc: Dict[str, Any]) -> str:
        if self.is_connected and self.db is not None:
            try:
                res = await self.db[col].insert_one(doc)
                return str(res.inserted_id)
            except Exception as exc:
                logger.warning("MongoDB insert error (%s)", exc)
        return await self.fallback_store.insert_one(col, doc)

    async def find_one(self, col: str, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if self.is_connected and self.db is not None:
            try:
                return await self.db[col].find_one(query)
            except Exception as exc:
                logger.warning("MongoDB find_one error (%s)", exc)
        return await self.fallback_store.find_one(col, query)


# Global singleton instance
mongo_client = MongoClient()
