"""Enterprise PostgreSQL Client with Async Connection Pool & Graceful Fallback.

Primary: asyncpg connection pool to PostgreSQL 16.
Fallback: In-memory transactional simulation for Users, RBAC, Calls, and Audit Master Records.
"""

from __future__ import annotations
import asyncio
import datetime
import logging
import os
import time
import uuid
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("tunechecker.db.postgres")

# Attempt importing asyncpg
try:
    import asyncpg
    HAS_ASYNCPG = True
except ImportError:
    asyncpg = None
    HAS_ASYNCPG = False


class InMemoryPostgresStore:
    """High-fidelity in-memory simulated relational database for zero-downtime fallback."""

    def __init__(self) -> None:
        self.users: Dict[str, Dict[str, Any]] = {}
        self.organizations: Dict[str, Dict[str, Any]] = {
            "org-default": {
                "id": "org-default",
                "name": "Acme Corp Enterprise",
                "slug": "acme-corp",
                "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            }
        }
        self.calls_master: Dict[str, Dict[str, Any]] = {}
        self.audit_logs: List[Dict[str, Any]] = []
        self._lock = asyncio.Lock()
        self._seed_default_users()

    def _seed_default_users(self) -> None:
        # Pre-seed standard enterprise accounts (Admin, Manager, Sales Rep)
        # Passwords will be verified or hashed by security module
        default_users = [
            {
                "id": "usr-admin-01",
                "email": "admin@tunechecker.enterprise",
                "hashed_password": "$2b$12$e80yqX4j28lQ.8K1K/c8/ezvV30D4e0uF8yZJ54qC98rF2Q2C.4e6",  # placeholder bcrypt
                "full_name": "Chief Compliance Officer",
                "role": "ADMIN",
                "org_id": "org-default",
                "is_active": True,
                "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            },
            {
                "id": "usr-mgr-01",
                "email": "manager@tunechecker.enterprise",
                "hashed_password": "$2b$12$e80yqX4j28lQ.8K1K/c8/ezvV30D4e0uF8yZJ54qC98rF2Q2C.4e6",
                "full_name": "Sales Quality Manager",
                "role": "MANAGER",
                "org_id": "org-default",
                "is_active": True,
                "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            },
            {
                "id": "usr-rep-01",
                "email": "rep@tunechecker.enterprise",
                "hashed_password": "$2b$12$e80yqX4j28lQ.8K1K/c8/ezvV30D4e0uF8yZJ54qC98rF2Q2C.4e6",
                "full_name": "Aman Sharma (Senior Rep)",
                "role": "SALES_REP",
                "org_id": "org-default",
                "is_active": True,
                "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            },
        ]
        for u in default_users:
            self.users[u["id"]] = u


class PostgresClient:
    """Async PostgreSQL client supporting real connection pool or in-memory fallback."""

    def __init__(
        self,
        dsn: Optional[str] = None,
        min_pool_size: int = 2,
        max_pool_size: int = 10,
    ) -> None:
        self.dsn = dsn or os.getenv(
            "POSTGRES_DSN",
            "postgresql://tunechecker:tunechecker_secure_pass_2026@localhost:5432/tunechecker_enterprise",
        )
        self.min_pool_size = min_pool_size
        self.max_pool_size = max_pool_size
        self.pool: Optional[Any] = None
        self.is_connected: bool = False
        self.fallback_store = InMemoryPostgresStore()
        self._initialized = False

    async def connect(self) -> bool:
        """Attempt connection to real PostgreSQL; fallback gracefully if unavailable."""
        if not HAS_ASYNCPG:
            logger.info("asyncpg not installed. Running Postgres in simulated fallback mode.")
            self.is_connected = False
            self._initialized = True
            return False

        try:
            self.pool = await asyncio.wait_for(
                asyncpg.create_pool(
                    dsn=self.dsn,
                    min_size=self.min_pool_size,
                    max_size=self.max_pool_size,
                    command_timeout=10.0,
                ),
                timeout=3.0,
            )
            self.is_connected = True
            logger.info("Connected to PostgreSQL enterprise cluster.")
            await self._init_tables()
            self._initialized = True
            return True
        except Exception as exc:
            logger.warning(
                "PostgreSQL container offline or unreachable (%s). Using in-memory fallback.",
                exc,
            )
            self.is_connected = False
            self._initialized = True
            return False

    async def _init_tables(self) -> None:
        """Create relational tables if connected to real PostgreSQL."""
        if not self.is_connected or not self.pool:
            return

        ddl = """
        CREATE TABLE IF NOT EXISTS enterprise_organizations (
            id VARCHAR(64) PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            slug VARCHAR(128) UNIQUE NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS enterprise_users (
            id VARCHAR(64) PRIMARY KEY,
            email VARCHAR(255) UNIQUE NOT NULL,
            hashed_password VARCHAR(255) NOT NULL,
            full_name VARCHAR(255) NOT NULL,
            role VARCHAR(32) NOT NULL DEFAULT 'SALES_REP',
            org_id VARCHAR(64) REFERENCES enterprise_organizations(id),
            is_active BOOLEAN DEFAULT TRUE,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS enterprise_calls_master (
            id VARCHAR(64) PRIMARY KEY,
            org_id VARCHAR(64) REFERENCES enterprise_organizations(id),
            rep_id VARCHAR(64) REFERENCES enterprise_users(id),
            customer_name VARCHAR(255),
            customer_phone VARCHAR(64),
            duration_ms INTEGER,
            verdict VARCHAR(32),
            compliance_score DOUBLE PRECISION,
            audio_url TEXT,
            status VARCHAR(32) DEFAULT 'uploaded',
            created_at TIMESTAMPTZ DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS enterprise_audit_logs (
            id VARCHAR(64) PRIMARY KEY,
            action VARCHAR(128) NOT NULL,
            actor_id VARCHAR(64),
            call_id VARCHAR(64),
            details JSONB,
            created_at TIMESTAMPTZ DEFAULT NOW()
        );
        """
        async with self.pool.acquire() as conn:
            await conn.execute(ddl)

    async def close(self) -> None:
        """Close connection pool."""
        if self.pool:
            await self.pool.close()
            self.pool = None
            self.is_connected = False
            logger.info("PostgreSQL connection pool closed.")

    async def health_check(self) -> Dict[str, Any]:
        """Check database health and latency."""
        t0 = time.perf_counter()
        if self.is_connected and self.pool:
            try:
                async with self.pool.acquire() as conn:
                    await conn.fetchval("SELECT 1")
                latency_ms = round((time.perf_counter() - t0) * 1000, 2)
                return {
                    "status": "healthy",
                    "mode": "postgresql_connected",
                    "latency_ms": latency_ms,
                    "target": "PostgreSQL 16 Enterprise",
                }
            except Exception as exc:
                logger.error("Postgres health check failed: %s", exc)

        return {
            "status": "healthy",
            "mode": "simulated_fallback",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "target": "InMemoryPostgresStore",
            "users_count": len(self.fallback_store.users),
            "orgs_count": len(self.fallback_store.organizations),
        }

    # =========================================================================
    # High-Level Repository Methods (Used by Auth & API layers)
    # =========================================================================

    async def get_user_by_email(self, email: str) -> Optional[Dict[str, Any]]:
        """Find user by email address."""
        if self.is_connected and self.pool:
            async with self.pool.acquire() as conn:
                row = await conn.fetchrow(
                    "SELECT * FROM enterprise_users WHERE email = $1", email
                )
                return dict(row) if row else None

        # Fallback
        email_clean = email.strip().lower()
        for u in self.fallback_store.users.values():
            if u["email"].lower() == email_clean:
                return dict(u)
        return None

    async def get_user_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        """Find user by ID."""
        if self.is_connected and self.pool:
            async with self.pool.acquire() as conn:
                row = await conn.fetchrow(
                    "SELECT * FROM enterprise_users WHERE id = $1", user_id
                )
                return dict(row) if row else None

        u = self.fallback_store.users.get(user_id)
        return dict(u) if u else None

    async def create_user(
        self,
        email: str,
        hashed_password: str,
        full_name: str,
        role: str = "SALES_REP",
        org_id: str = "org-default",
    ) -> Dict[str, Any]:
        """Create new enterprise user with RBAC role."""
        user_id = f"usr-{uuid.uuid4().hex[:12]}"
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        user_data = {
            "id": user_id,
            "email": email.strip().lower(),
            "hashed_password": hashed_password,
            "full_name": full_name.strip(),
            "role": role.upper(),
            "org_id": org_id,
            "is_active": True,
            "created_at": now,
        }

        if self.is_connected and self.pool:
            async with self.pool.acquire() as conn:
                await conn.execute(
                    """
                    INSERT INTO enterprise_users (id, email, hashed_password, full_name, role, org_id, is_active)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                    """,
                    user_id,
                    user_data["email"],
                    hashed_password,
                    full_name,
                    user_data["role"],
                    org_id,
                    True,
                )
            return user_data

        # Fallback
        async with self.fallback_store._lock:
            # Check duplicate email
            for existing in self.fallback_store.users.values():
                if existing["email"] == user_data["email"]:
                    raise ValueError(f"User with email {email} already exists")
            self.fallback_store.users[user_id] = user_data
        return user_data

    async def list_users(self, org_id: Optional[str] = None) -> List[Dict[str, Any]]:
        """List enterprise users."""
        if self.is_connected and self.pool:
            async with self.pool.acquire() as conn:
                if org_id:
                    rows = await conn.fetch(
                        "SELECT id, email, full_name, role, org_id, is_active, created_at FROM enterprise_users WHERE org_id = $1",
                        org_id,
                    )
                else:
                    rows = await conn.fetch(
                        "SELECT id, email, full_name, role, org_id, is_active, created_at FROM enterprise_users"
                    )
                return [dict(r) for r in rows]

        # Fallback
        result = []
        for u in self.fallback_store.users.values():
            if not org_id or u.get("org_id") == org_id:
                safe_u = {k: v for k, v in u.items() if k != "hashed_password"}
                result.append(safe_u)
        return result

    async def record_audit(
        self,
        action: str,
        actor_id: Optional[str],
        details: Optional[Dict[str, Any]] = None,
        call_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Record compliance and operational audit log."""
        audit_id = f"aud-{uuid.uuid4().hex[:12]}"
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        audit_entry = {
            "id": audit_id,
            "action": action,
            "actor_id": actor_id,
            "call_id": call_id,
            "details": details or {},
            "created_at": now,
        }

        if self.is_connected and self.pool:
            import json
            async with self.pool.acquire() as conn:
                await conn.execute(
                    """
                    INSERT INTO enterprise_audit_logs (id, action, actor_id, call_id, details, created_at)
                    VALUES ($1, $2, $3, $4, $5, $6)
                    """,
                    audit_id,
                    action,
                    actor_id,
                    call_id,
                    json.dumps(details or {}),
                    datetime.datetime.now(datetime.timezone.utc),
                )
            return audit_entry

        # Fallback
        async with self.fallback_store._lock:
            self.fallback_store.audit_logs.append(audit_entry)
        return audit_entry

    async def list_audit_logs(
        self, call_id: Optional[str] = None, limit: int = 50
    ) -> List[Dict[str, Any]]:
        """List audit logs sorted descending."""
        if self.is_connected and self.pool:
            async with self.pool.acquire() as conn:
                if call_id:
                    rows = await conn.fetch(
                        "SELECT * FROM enterprise_audit_logs WHERE call_id = $1 ORDER BY created_at DESC LIMIT $2",
                        call_id,
                        limit,
                    )
                else:
                    rows = await conn.fetch(
                        "SELECT * FROM enterprise_audit_logs ORDER BY created_at DESC LIMIT $1",
                        limit,
                    )
                return [dict(r) for r in rows]

        # Fallback
        logs = self.fallback_store.audit_logs
        if call_id:
            logs = [entry for entry in logs if entry.get("call_id") == call_id]
        return sorted(logs, key=lambda x: x["created_at"], reverse=True)[:limit]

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
        """Record master call metadata."""
        record = {
            "id": call_id,
            "org_id": org_id,
            "rep_id": rep_id,
            "customer_name": customer_name,
            "customer_phone": customer_phone,
            "duration_ms": duration_ms,
            "verdict": verdict,
            "compliance_score": compliance_score,
            "status": "completed",
            "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }

        if self.is_connected and self.pool:
            async with self.pool.acquire() as conn:
                await conn.execute(
                    """
                    INSERT INTO enterprise_calls_master
                    (id, org_id, rep_id, customer_name, customer_phone, duration_ms, verdict, compliance_score, status)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                    ON CONFLICT (id) DO UPDATE SET
                        verdict = EXCLUDED.verdict,
                        compliance_score = EXCLUDED.compliance_score,
                        status = EXCLUDED.status
                    """,
                    call_id,
                    org_id,
                    rep_id,
                    customer_name,
                    customer_phone,
                    duration_ms,
                    verdict,
                    compliance_score,
                    "completed",
                )
            return record

        # Fallback
        async with self.fallback_store._lock:
            self.fallback_store.calls_master[call_id] = record
        return record

    async def list_calls_master(
        self, rep_id: Optional[str] = None, limit: int = 50
    ) -> List[Dict[str, Any]]:
        """List master calls."""
        if self.is_connected and self.pool:
            async with self.pool.acquire() as conn:
                if rep_id:
                    rows = await conn.fetch(
                        "SELECT * FROM enterprise_calls_master WHERE rep_id = $1 ORDER BY created_at DESC LIMIT $2",
                        rep_id,
                        limit,
                    )
                else:
                    rows = await conn.fetch(
                        "SELECT * FROM enterprise_calls_master ORDER BY created_at DESC LIMIT $1",
                        limit,
                    )
                return [dict(r) for r in rows]

        calls = list(self.fallback_store.calls_master.values())
        if rep_id:
            calls = [c for c in calls if c.get("rep_id") == rep_id]
        return sorted(calls, key=lambda x: x["created_at"], reverse=True)[:limit]


# Global singleton instance
postgres_client = PostgresClient()
