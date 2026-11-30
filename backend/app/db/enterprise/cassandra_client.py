"""Enterprise Cassandra Client for High-Throughput Acoustic Telemetry & Safe Fallback.

Primary: cassandra.cluster.Cluster (Cassandra 4.1 / ScyllaDB, Port 9042).
Fallback: In-memory partition-keyed time-series store for acoustic frames (F0 pitch, RMS dBFS, ZCR per 100ms).
"""

from __future__ import annotations
import asyncio
import logging
import os
import time
from typing import Any, Dict, List, Optional

logger = logging.getLogger("tunechecker.db.cassandra")

# Attempt importing cassandra driver
try:
    from cassandra.cluster import Cluster
    from cassandra.query import BatchStatement, ConsistencyLevel
    HAS_CASSANDRA = True
except ImportError:
    Cluster = None
    BatchStatement = None
    ConsistencyLevel = None
    HAS_CASSANDRA = False


class InMemoryCassandraStore:
    """Thread-safe in-memory time-series store partitioned by call_id."""

    def __init__(self) -> None:
        # call_id -> dict of offset_ms -> point
        self._partitions: Dict[str, Dict[int, Dict[str, Any]]] = {}
        self._lock = asyncio.Lock()

    async def insert_batch(self, call_id: str, points: List[Dict[str, Any]]) -> int:
        async with self._lock:
            partition = self._partitions.setdefault(call_id, {})
            count = 0
            for pt in points:
                offset_ms = int(pt.get("offset_ms", 0))
                partition[offset_ms] = {
                    "call_id": call_id,
                    "offset_ms": offset_ms,
                    "speaker": str(pt.get("speaker", "agent")),
                    "f0_hz": round(float(pt.get("f0_hz", 0.0)), 2),
                    "rms_dbfs": round(float(pt.get("rms_dbfs", -60.0)), 2),
                    "zcr": round(float(pt.get("zcr", 0.0)), 4),
                    "energy": round(float(pt.get("energy", 0.0)), 4),
                }
                count += 1
            return count

    async def get_range(
        self, call_id: str, start_ms: int = 0, end_ms: Optional[int] = None, limit: int = 2000
    ) -> List[Dict[str, Any]]:
        async with self._lock:
            partition = self._partitions.get(call_id, {})
            sorted_offsets = sorted(partition.keys())
            results: List[Dict[str, Any]] = []
            for offset in sorted_offsets:
                if offset < start_ms:
                    continue
                if end_ms is not None and offset > end_ms:
                    break
                results.append(partition[offset])
                if len(results) >= limit:
                    break
            return results

    async def get_summary(self, call_id: str) -> Dict[str, Any]:
        async with self._lock:
            partition = self._partitions.get(call_id, {})
            if not partition:
                return {
                    "call_id": call_id,
                    "total_frames": 0,
                    "avg_f0_hz": 0.0,
                    "min_f0_hz": 0.0,
                    "max_f0_hz": 0.0,
                    "avg_rms_dbfs": -60.0,
                    "speech_active_ratio": 0.0,
                }

            f0s = [p["f0_hz"] for p in partition.values() if p["f0_hz"] > 40.0]
            dbfs_vals = [p["rms_dbfs"] for p in partition.values()]
            voiced_frames = len(f0s)
            total = len(partition)

            return {
                "call_id": call_id,
                "total_frames": total,
                "voiced_frames": voiced_frames,
                "speech_active_ratio": round(voiced_frames / max(1, total), 3),
                "avg_f0_hz": round(sum(f0s) / len(f0s), 1) if f0s else 0.0,
                "min_f0_hz": round(min(f0s), 1) if f0s else 0.0,
                "max_f0_hz": round(max(f0s), 1) if f0s else 0.0,
                "avg_rms_dbfs": round(sum(dbfs_vals) / len(dbfs_vals), 1) if dbfs_vals else -60.0,
            }


class CassandraClient:
    """Cassandra 4.1 client for high-throughput acoustic telemetry."""

    def __init__(
        self,
        hosts: Optional[List[str]] = None,
        port: int = 9042,
        keyspace: str = "tunechecker_telemetry",
    ) -> None:
        self.hosts = hosts or [os.getenv("CASSANDRA_HOST", "127.0.0.1")]
        self.port = int(os.getenv("CASSANDRA_PORT", str(port)))
        self.keyspace = keyspace
        self.cluster: Optional[Any] = None
        self.session: Optional[Any] = None
        self.is_connected: bool = False
        self.fallback_store = InMemoryCassandraStore()
        self._prepared_insert: Optional[Any] = None
        self._initialized = False

    async def connect(self) -> bool:
        """Attempt connection to Cassandra cluster in background thread; fallback safely."""
        if not HAS_CASSANDRA:
            logger.info("cassandra-driver not installed. Using in-memory telemetry simulation.")
            self.is_connected = False
            self._initialized = True
            return False

        def _sync_connect():
            cluster = Cluster(
                contact_points=self.hosts,
                port=self.port,
                connect_timeout=2.0,
                control_connection_timeout=2.0,
            )
            session = cluster.connect()
            # Ensure keyspace and table
            session.execute(
                f"""
                CREATE KEYSPACE IF NOT EXISTS {self.keyspace}
                WITH replication = {{'class': 'SimpleStrategy', 'replication_factor': 1}}
                """
            )
            session.set_keyspace(self.keyspace)
            session.execute(
                """
                CREATE TABLE IF NOT EXISTS acoustic_telemetry (
                    call_id text,
                    offset_ms int,
                    speaker text,
                    f0_hz float,
                    rms_dbfs float,
                    zcr float,
                    energy float,
                    PRIMARY KEY ((call_id), offset_ms)
                ) WITH CLUSTERING ORDER BY (offset_ms ASC);
                """
            )
            prepared = session.prepare(
                """
                INSERT INTO acoustic_telemetry
                (call_id, offset_ms, speaker, f0_hz, rms_dbfs, zcr, energy)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """
            )
            return cluster, session, prepared

        try:
            loop = asyncio.get_running_loop()
            cluster, session, prepared = await asyncio.wait_for(
                loop.run_in_executor(None, _sync_connect),
                timeout=4.0,
            )
            self.cluster = cluster
            self.session = session
            self._prepared_insert = prepared
            self.is_connected = True
            self._initialized = True
            logger.info("Connected to Cassandra 4.1 Telemetry Cluster.")
            return True
        except Exception as exc:
            logger.warning("Cassandra container offline (%s). Using in-memory telemetry fallback.", exc)
            self.is_connected = False
            self._initialized = True
            return False

    async def close(self) -> None:
        """Shutdown cluster session."""
        if self.cluster:
            loop = asyncio.get_running_loop()
            await loop.run_in_executor(None, self.cluster.shutdown)
            self.cluster = None
            self.session = None
            self.is_connected = False
            logger.info("Cassandra cluster shutdown.")

    async def health_check(self) -> Dict[str, Any]:
        """Check Cassandra cluster status."""
        t0 = time.perf_counter()
        if self.is_connected and self.session:
            try:
                loop = asyncio.get_running_loop()
                await loop.run_in_executor(
                    None,
                    lambda: self.session.execute("SELECT now() FROM system.local;"),
                )
                latency_ms = round((time.perf_counter() - t0) * 1000, 2)
                return {
                    "status": "healthy",
                    "mode": "cassandra_connected",
                    "latency_ms": latency_ms,
                    "target": "Cassandra 4.1 / ScyllaDB (Port 9042)",
                }
            except Exception as exc:
                logger.error("Cassandra health check failed: %s", exc)

        return {
            "status": "healthy",
            "mode": "simulated_fallback",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "target": "InMemoryCassandraStore",
            "partitions_count": len(self.fallback_store._partitions),
        }

    # =========================================================================
    # High-Throughput Batch Ingestion & Telemetry Queries
    # =========================================================================

    async def insert_telemetry_batch(
        self, call_id: str, points: List[Dict[str, Any]]
    ) -> int:
        """Insert batch of acoustic points (100ms sampling window)."""
        if not points:
            return 0

        if self.is_connected and self.session and self._prepared_insert:
            try:
                loop = asyncio.get_running_loop()

                def _sync_batch():
                    # Batch up to 50 statements per statement block for Cassandra performance
                    chunk_size = 50
                    total = 0
                    for i in range(0, len(points), chunk_size):
                        chunk = points[i : i + chunk_size]
                        batch = BatchStatement(consistency_level=ConsistencyLevel.ONE)
                        for pt in chunk:
                            batch.add(
                                self._prepared_insert,
                                (
                                    call_id,
                                    int(pt.get("offset_ms", 0)),
                                    str(pt.get("speaker", "agent")),
                                    float(pt.get("f0_hz", 0.0)),
                                    float(pt.get("rms_dbfs", -60.0)),
                                    float(pt.get("zcr", 0.0)),
                                    float(pt.get("energy", 0.0)),
                                ),
                            )
                        self.session.execute(batch)
                        total += len(chunk)
                    return total

                return await loop.run_in_executor(None, _sync_batch)
            except Exception as exc:
                logger.warning("Cassandra batch insert failed (%s), fallback to memory", exc)

        return await self.fallback_store.insert_batch(call_id, points)

    async def get_telemetry(
        self,
        call_id: str,
        start_ms: int = 0,
        end_ms: Optional[int] = None,
        limit: int = 2000,
    ) -> List[Dict[str, Any]]:
        """Retrieve acoustic telemetry points in time order."""
        if self.is_connected and self.session:
            try:
                loop = asyncio.get_running_loop()

                def _sync_query():
                    if end_ms is not None:
                        cql = f"""
                        SELECT call_id, offset_ms, speaker, f0_hz, rms_dbfs, zcr, energy
                        FROM acoustic_telemetry
                        WHERE call_id = %s AND offset_ms >= %s AND offset_ms <= %s
                        LIMIT %s
                        """
                        rows = self.session.execute(cql, (call_id, start_ms, end_ms, limit))
                    else:
                        cql = f"""
                        SELECT call_id, offset_ms, speaker, f0_hz, rms_dbfs, zcr, energy
                        FROM acoustic_telemetry
                        WHERE call_id = %s AND offset_ms >= %s
                        LIMIT %s
                        """
                        rows = self.session.execute(cql, (call_id, start_ms, limit))
                    return [
                        {
                            "call_id": r.call_id,
                            "offset_ms": r.offset_ms,
                            "speaker": r.speaker,
                            "f0_hz": round(r.f0_hz, 2),
                            "rms_dbfs": round(r.rms_dbfs, 2),
                            "zcr": round(r.zcr, 4),
                            "energy": round(r.energy, 4),
                        }
                        for r in rows
                    ]

                return await loop.run_in_executor(None, _sync_query)
            except Exception as exc:
                logger.warning("Cassandra query failed (%s), fallback to memory", exc)

        return await self.fallback_store.get_range(call_id, start_ms, end_ms, limit)

    async def get_telemetry_summary(self, call_id: str) -> Dict[str, Any]:
        """Calculate pitch, volume, and voicing summary statistics."""
        # Query telemetry points (up to 5000 frames) and compute summary
        points = await self.get_telemetry(call_id, limit=5000)
        if not points:
            return await self.fallback_store.get_summary(call_id)

        f0s = [p["f0_hz"] for p in points if p["f0_hz"] > 40.0]
        dbfs_vals = [p["rms_dbfs"] for p in points]
        voiced_frames = len(f0s)
        total = len(points)

        return {
            "call_id": call_id,
            "total_frames": total,
            "voiced_frames": voiced_frames,
            "speech_active_ratio": round(voiced_frames / max(1, total), 3),
            "avg_f0_hz": round(sum(f0s) / len(f0s), 1) if f0s else 0.0,
            "min_f0_hz": round(min(f0s), 1) if f0s else 0.0,
            "max_f0_hz": round(max(f0s), 1) if f0s else 0.0,
            "avg_rms_dbfs": round(sum(dbfs_vals) / len(dbfs_vals), 1) if dbfs_vals else -60.0,
        }


# Global singleton instance
cassandra_client = CassandraClient()
