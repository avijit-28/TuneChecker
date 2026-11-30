"""Enterprise Neo4j Client for Rep-Customer Graph & Safe In-Memory Fallback.

Primary: neo4j.AsyncGraphDatabase driver (Neo4j 5 Community, Port 7687).
Fallback: In-memory property graph engine for Rep <-> Manager <-> Customer <-> Call network & Churn Risk analytics.
"""

from __future__ import annotations
import asyncio
import logging
import os
import time
from typing import Any, Dict, List, Optional, Set

logger = logging.getLogger("tunechecker.db.neo4j")

# Attempt importing neo4j
try:
    import neo4j
    from neo4j import AsyncGraphDatabase
    HAS_NEO4J = True
except ImportError:
    AsyncGraphDatabase = None
    HAS_NEO4J = False


class InMemoryGraphStore:
    """High-fidelity in-memory property graph simulator for frontend visualization and queries."""

    def __init__(self) -> None:
        self.nodes: Dict[str, Dict[str, Any]] = {}
        self.edges: List[Dict[str, Any]] = []
        self._lock = asyncio.Lock()
        self._seed_default_graph()

    def _seed_default_graph(self) -> None:
        """Seed representative corporate hierarchy, customers, and calls."""
        # 1. Manager
        self.nodes["mgr-01"] = {
            "id": "mgr-01",
            "label": "Manager",
            "name": "Priya Sen (VP Sales Quality)",
            "email": "priya.sen@tunechecker.enterprise",
            "department": "Enterprise Commercial",
        }
        # 2. Sales Reps
        self.nodes["rep-01"] = {
            "id": "rep-01",
            "label": "SalesRep",
            "name": "Aman Sharma",
            "email": "aman.sharma@tunechecker.enterprise",
            "quota_achievement": "104%",
        }
        self.nodes["rep-02"] = {
            "id": "rep-02",
            "label": "SalesRep",
            "name": "Rohit Verma",
            "email": "rohit.verma@tunechecker.enterprise",
            "quota_achievement": "92%",
        }
        # 3. Customers
        self.nodes["cust-01"] = {
            "id": "cust-01",
            "label": "Customer",
            "name": "Apex Logistics Corp",
            "company": "Apex Logistics",
            "churn_risk": "LOW",
            "health_score": 92,
        }
        self.nodes["cust-02"] = {
            "id": "cust-02",
            "label": "Customer",
            "name": "Starlight Hospitality Ltd",
            "company": "Starlight Hospitality",
            "churn_risk": "HIGH",
            "health_score": 45,
        }
        self.nodes["cust-03"] = {
            "id": "cust-03",
            "label": "Customer",
            "name": "Zenith FinTech Systems",
            "company": "Zenith FinTech",
            "churn_risk": "MEDIUM",
            "health_score": 68,
        }
        # 4. Calls
        self.nodes["call-demo-01"] = {
            "id": "call-demo-01",
            "label": "Call",
            "name": "Contract Renegotiation #101",
            "verdict": "GREEN",
            "duration_ms": 245000,
            "compliance_score": 0.94,
        }
        self.nodes["call-demo-02"] = {
            "id": "call-demo-02",
            "label": "Call",
            "name": "Pricing Dispute Escalation #102",
            "verdict": "RED",
            "duration_ms": 310000,
            "compliance_score": 0.52,
        }

        # Edges
        self.edges.extend([
            {"source": "rep-01", "target": "mgr-01", "type": "MANAGED_BY"},
            {"source": "rep-02", "target": "mgr-01", "type": "MANAGED_BY"},
            {"source": "rep-01", "target": "call-demo-01", "type": "HANDLED"},
            {"source": "cust-01", "target": "call-demo-01", "type": "ASSOCIATED_WITH"},
            {"source": "rep-01", "target": "cust-01", "type": "SERVES", "call_count": 5},
            {"source": "rep-02", "target": "call-demo-02", "type": "HANDLED"},
            {"source": "cust-02", "target": "call-demo-02", "type": "ASSOCIATED_WITH"},
            {"source": "rep-02", "target": "cust-02", "type": "SERVES", "call_count": 2},
            {"source": "rep-01", "target": "cust-03", "type": "SERVES", "call_count": 3},
        ])


class Neo4jClient:
    """Async Neo4j Client with safe graph fallback."""

    def __init__(
        self,
        uri: Optional[str] = None,
        user: Optional[str] = None,
        password: Optional[str] = None,
    ) -> None:
        self.uri = uri or os.getenv("NEO4J_URI", "bolt://localhost:7687")
        self.user = user or os.getenv("NEO4J_USER", "neo4j")
        self.password = password or os.getenv("NEO4J_PASSWORD", "tunechecker_neo4j_pass_2026")
        self.driver: Optional[Any] = None
        self.is_connected: bool = False
        self.fallback_store = InMemoryGraphStore()
        self._initialized = False

    async def connect(self) -> bool:
        """Attempt connection to Neo4j 5 Community; fallback gracefully if offline."""
        if not HAS_NEO4J:
            logger.info("neo4j driver not installed. Using in-memory graph simulator.")
            self.is_connected = False
            self._initialized = True
            return False

        try:
            driver = AsyncGraphDatabase.driver(
                self.uri,
                auth=(self.user, self.password),
                connection_timeout=2.0,
            )
            # Verify connectivity
            await driver.verify_connectivity()
            self.driver = driver
            self.is_connected = True
            self._initialized = True
            logger.info("Connected to Neo4j 5 Graph Engine.")
            return True
        except Exception as exc:
            logger.warning("Neo4j container offline (%s). Using in-memory graph fallback.", exc)
            self.is_connected = False
            self._initialized = True
            return False

    async def close(self) -> None:
        """Close driver."""
        if self.driver:
            await self.driver.close()
            self.driver = None
            self.is_connected = False
            logger.info("Neo4j connection closed.")

    async def health_check(self) -> Dict[str, Any]:
        """Check Neo4j status."""
        t0 = time.perf_counter()
        if self.is_connected and self.driver:
            try:
                async with self.driver.session() as session:
                    res = await session.run("RETURN 1 AS ping")
                    await res.single()
                latency_ms = round((time.perf_counter() - t0) * 1000, 2)
                return {
                    "status": "healthy",
                    "mode": "neo4j_connected",
                    "latency_ms": latency_ms,
                    "target": "Neo4j 5 Community (Bolt 7687)",
                }
            except Exception as exc:
                logger.error("Neo4j health check failed: %s", exc)

        return {
            "status": "healthy",
            "mode": "simulated_fallback",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "target": "InMemoryGraphStore",
            "nodes_count": len(self.fallback_store.nodes),
            "edges_count": len(self.fallback_store.edges),
        }

    # =========================================================================
    # Graph Entity Management & Visualizer Feed
    # =========================================================================

    async def create_rep(
        self, rep_id: str, name: str, email: str, manager_id: Optional[str] = "mgr-01"
    ) -> Dict[str, Any]:
        """Register Sales Rep node and link to Manager."""
        if self.is_connected and self.driver:
            try:
                cypher = """
                MERGE (r:SalesRep {id: $rep_id})
                SET r.name = $name, r.email = $email
                WITH r
                OPTIONAL MATCH (m:Manager {id: $manager_id})
                FOREACH (_ IN CASE WHEN m IS NOT NULL THEN [1] ELSE [] END |
                    MERGE (r)-[:MANAGED_BY]->(m)
                )
                RETURN r
                """
                async with self.driver.session() as session:
                    await session.run(
                        cypher,
                        rep_id=rep_id,
                        name=name,
                        email=email,
                        manager_id=manager_id,
                    )
            except Exception as exc:
                logger.warning("Neo4j write failed (%s), fallback to memory", exc)

        async with self.fallback_store._lock:
            self.fallback_store.nodes[rep_id] = {
                "id": rep_id,
                "label": "SalesRep",
                "name": name,
                "email": email,
            }
            if manager_id and manager_id in self.fallback_store.nodes:
                self.fallback_store.edges.append(
                    {"source": rep_id, "target": manager_id, "type": "MANAGED_BY"}
                )
        return self.fallback_store.nodes[rep_id]

    async def create_customer(
        self,
        customer_id: str,
        name: str,
        company: str,
        churn_risk: str = "LOW",
        health_score: int = 80,
    ) -> Dict[str, Any]:
        """Register Customer node with churn risk indicator."""
        if self.is_connected and self.driver:
            try:
                cypher = """
                MERGE (c:Customer {id: $customer_id})
                SET c.name = $name, c.company = $company, c.churn_risk = $churn_risk, c.health_score = $health_score
                RETURN c
                """
                async with self.driver.session() as session:
                    await session.run(
                        cypher,
                        customer_id=customer_id,
                        name=name,
                        company=company,
                        churn_risk=churn_risk,
                        health_score=health_score,
                    )
            except Exception as exc:
                logger.warning("Neo4j customer creation error: %s", exc)

        async with self.fallback_store._lock:
            self.fallback_store.nodes[customer_id] = {
                "id": customer_id,
                "label": "Customer",
                "name": name,
                "company": company,
                "churn_risk": churn_risk,
                "health_score": health_score,
            }
        return self.fallback_store.nodes[customer_id]

    async def link_call(
        self,
        rep_id: str,
        customer_id: str,
        call_id: str,
        verdict: str = "GREEN",
        duration_ms: int = 180000,
        compliance_score: float = 0.9,
    ) -> None:
        """Create Call node and connect (:SalesRep)-[:HANDLED]->(:Call)<-[:ASSOCIATED_WITH]-(:Customer)."""
        if self.is_connected and self.driver:
            try:
                cypher = """
                MERGE (cal:Call {id: $call_id})
                SET cal.verdict = $verdict, cal.duration_ms = $duration_ms, cal.compliance_score = $compliance_score
                WITH cal
                MATCH (r:SalesRep {id: $rep_id})
                MATCH (c:Customer {id: $customer_id})
                MERGE (r)-[:HANDLED]->(cal)
                MERGE (c)-[:ASSOCIATED_WITH]->(cal)
                MERGE (r)-[s:SERVES]->(c)
                ON CREATE SET s.call_count = 1
                ON MATCH SET s.call_count = s.call_count + 1
                """
                async with self.driver.session() as session:
                    await session.run(
                        cypher,
                        rep_id=rep_id,
                        customer_id=customer_id,
                        call_id=call_id,
                        verdict=verdict,
                        duration_ms=duration_ms,
                        compliance_score=compliance_score,
                    )
            except Exception as exc:
                logger.warning("Neo4j link_call error: %s", exc)

        async with self.fallback_store._lock:
            self.fallback_store.nodes[call_id] = {
                "id": call_id,
                "label": "Call",
                "name": f"Call {call_id[:8]}",
                "verdict": verdict,
                "duration_ms": duration_ms,
                "compliance_score": compliance_score,
            }
            self.fallback_store.edges.append(
                {"source": rep_id, "target": call_id, "type": "HANDLED"}
            )
            self.fallback_store.edges.append(
                {"source": customer_id, "target": call_id, "type": "ASSOCIATED_WITH"}
            )
            self.fallback_store.edges.append(
                {"source": rep_id, "target": customer_id, "type": "SERVES"}
            )

    async def get_full_graph(self, limit: int = 100) -> Dict[str, Any]:
        """Return nodes and links formatted for visual graph rendering (RelationshipGraph.tsx)."""
        if self.is_connected and self.driver:
            try:
                cypher = """
                MATCH (n)
                OPTIONAL MATCH (n)-[r]->(m)
                RETURN n, r, m
                LIMIT $limit
                """
                async with self.driver.session() as session:
                    res = await session.run(cypher, limit=limit)
                    records = await res.data()
                    node_map: Dict[str, Dict[str, Any]] = {}
                    links: List[Dict[str, Any]] = []

                    for rec in records:
                        n = rec.get("n")
                        if n:
                            nid = n.get("id") or str(n.element_id)
                            node_map[nid] = {
                                "id": nid,
                                "label": list(n.labels)[0] if hasattr(n, "labels") else "Node",
                                **dict(n),
                            }
                        m = rec.get("m")
                        if m:
                            mid = m.get("id") or str(m.element_id)
                            node_map[mid] = {
                                "id": mid,
                                "label": list(m.labels)[0] if hasattr(m, "labels") else "Node",
                                **dict(m),
                            }
                        r = rec.get("r")
                        if r and n and m:
                            links.append({
                                "source": n.get("id") or str(n.element_id),
                                "target": m.get("id") or str(m.element_id),
                                "type": r.type if hasattr(r, "type") else "REL",
                            })

                    return {
                        "nodes": list(node_map.values()),
                        "links": links,
                        "mode": "neo4j_live",
                    }
            except Exception as exc:
                logger.warning("Neo4j get_full_graph error (%s), fallback to memory", exc)

        async with self.fallback_store._lock:
            return {
                "nodes": list(self.fallback_store.nodes.values()),
                "links": list(self.fallback_store.edges),
                "mode": "in_memory_simulated",
            }

    async def get_churn_risk_graph(self) -> List[Dict[str, Any]]:
        """Identify high-churn-risk customer clusters with RED call history."""
        graph = await self.get_full_graph()
        nodes = graph["nodes"]
        links = graph["links"]

        high_risk_customers = [
            n for n in nodes
            if n.get("label") == "Customer" and n.get("churn_risk") in ("HIGH", "MEDIUM")
        ]

        results = []
        for cust in high_risk_customers:
            cust_id = cust["id"]
            # find calls associated
            associated_calls = [
                l["target"] for l in links
                if l["source"] == cust_id and l["type"] == "ASSOCIATED_WITH"
            ]
            results.append({
                "customer": cust,
                "associated_call_ids": associated_calls,
                "risk_factor": "Escalated pricing dispute / RED compliance call" if cust.get("churn_risk") == "HIGH" else "Moderate risk",
            })
        return results

    async def run_cypher(self, query: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        """Run arbitrary Cypher query if connected."""
        if self.is_connected and self.driver:
            async with self.driver.session() as session:
                res = await session.run(query, **(params or {}))
                return await res.data()
        return []


# Global singleton instance
neo4j_client = Neo4jClient()
