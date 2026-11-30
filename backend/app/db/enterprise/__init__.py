"""Enterprise Polyglot Database Adapters Module.

Provides connection pools, high-performance querying, and seamless in-memory fallbacks for:
1. PostgreSQL 16 (Users, RBAC, Calls, Master Audits)
2. Redis 7 (Cache, Sliding-Window Rate Limiting, Pub/Sub)
3. MongoDB 7 (Utterance Transcripts, Raw Payloads, Rich Prompts)
4. Cassandra 4.1 / ScyllaDB (High-Throughput Acoustic Telemetry Time-Series)
5. Neo4j 5 Community (Org Hierarchy, Rep <-> Customer Graph, Churn Risk)
6. Elasticsearch 8 (Lightning Full-Text Search, Keyword Highlighting)
"""

from __future__ import annotations
import asyncio
import logging
from typing import Any, Dict

from app.db.enterprise.postgres import postgres_client, PostgresClient
from app.db.enterprise.redis_client import redis_client, RedisClient
from app.db.enterprise.mongo import mongo_client, MongoClient
from app.db.enterprise.cassandra_client import cassandra_client, CassandraClient
from app.db.enterprise.neo4j_client import neo4j_client, Neo4jClient
from app.db.enterprise.elastic import elastic_client, ElasticClient

logger = logging.getLogger("tunechecker.db.enterprise")

__all__ = [
    "postgres_client",
    "redis_client",
    "mongo_client",
    "cassandra_client",
    "neo4j_client",
    "elastic_client",
    "PostgresClient",
    "RedisClient",
    "MongoClient",
    "CassandraClient",
    "Neo4jClient",
    "ElasticClient",
    "init_enterprise_databases",
    "close_enterprise_databases",
    "get_enterprise_health",
]


async def init_enterprise_databases() -> Dict[str, bool]:
    """Initialize connections to all 6 enterprise database layers in parallel."""
    logger.info("Initializing Enterprise Polyglot Database adapters...")
    results = await asyncio.gather(
        postgres_client.connect(),
        redis_client.connect(),
        mongo_client.connect(),
        cassandra_client.connect(),
        neo4j_client.connect(),
        elastic_client.connect(),
        return_exceptions=True,
    )

    names = ["postgres", "redis", "mongo", "cassandra", "neo4j", "elastic"]
    status_map: Dict[str, bool] = {}
    for name, res in zip(names, results):
        if isinstance(res, Exception):
            logger.warning("Database init failed for %s: %s (fallback active)", name, res)
            status_map[name] = False
        else:
            status_map[name] = bool(res)

    logger.info("Enterprise database initialization complete: %s", status_map)
    return status_map


async def close_enterprise_databases() -> None:
    """Safely close all enterprise database pools."""
    logger.info("Closing Enterprise Database connections...")
    await asyncio.gather(
        postgres_client.close(),
        redis_client.close(),
        mongo_client.close(),
        cassandra_client.close(),
        neo4j_client.close(),
        elastic_client.close(),
        return_exceptions=True,
    )
    logger.info("Enterprise Database connections closed.")


async def get_enterprise_health() -> Dict[str, Any]:
    """Run health checks across all 6 database backends."""
    checks = await asyncio.gather(
        postgres_client.health_check(),
        redis_client.health_check(),
        mongo_client.health_check(),
        cassandra_client.health_check(),
        neo4j_client.health_check(),
        elastic_client.health_check(),
        return_exceptions=True,
    )

    names = ["postgres", "redis", "mongo", "cassandra", "neo4j", "elastic"]
    report: Dict[str, Any] = {}
    for name, res in zip(names, checks):
        if isinstance(res, Exception):
            report[name] = {"status": "degraded", "error": str(res)}
        else:
            report[name] = res
    return report
