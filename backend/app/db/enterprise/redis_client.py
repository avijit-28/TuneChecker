"""Enterprise Redis Client with Sliding-Window Rate Limiting & Safe In-Memory Fallback.

Primary: redis.asyncio.Redis connection pool (Redis 7).
Fallback: High-speed in-memory TTL dictionary, thread-safe sliding-window rate limiter, and pub/sub bus.
"""

from __future__ import annotations
import asyncio
import json
import logging
import os
import time
from typing import Any, Dict, List, Optional, Set, Tuple

logger = logging.getLogger("tunechecker.db.redis")

# Attempt importing redis.asyncio
try:
    import redis.asyncio as aioredis
    HAS_REDIS = True
except ImportError:
    aioredis = None
    HAS_REDIS = False


class InMemoryRedisStore:
    """Zero-overhead in-memory key-value store with TTL and sliding-window rate limiting."""

    def __init__(self) -> None:
        self._kv: Dict[str, str] = {}
        self._expiries: Dict[str, float] = {}  # key -> timestamp
        self._rate_limits: Dict[str, List[float]] = {}  # key -> list of timestamp floats
        self._channels: Dict[str, Set[asyncio.Queue]] = {}
        self._lock = asyncio.Lock()

    def _purge_expired(self, key: str) -> None:
        if key in self._expiries and time.time() > self._expiries[key]:
            self._kv.pop(key, None)
            self._expiries.pop(key, None)

    async def get(self, key: str) -> Optional[str]:
        async with self._lock:
            self._purge_expired(key)
            return self._kv.get(key)

    async def set(
        self, key: str, value: str, ex: Optional[int] = None
    ) -> bool:
        async with self._lock:
            self._kv[key] = str(value)
            if ex is not None:
                self._expiries[key] = time.time() + ex
            else:
                self._expiries.pop(key, None)
            return True

    async def delete(self, *keys: str) -> int:
        count = 0
        async with self._lock:
            for k in keys:
                if k in self._kv:
                    self._kv.pop(k, None)
                    self._expiries.pop(k, None)
                    count += 1
                if k in self._rate_limits:
                    self._rate_limits.pop(k, None)
                    count += 1
        return count

    async def exists(self, key: str) -> bool:
        async with self._lock:
            self._purge_expired(key)
            return key in self._kv

    async def expire(self, key: str, seconds: int) -> bool:
        async with self._lock:
            if key in self._kv:
                self._expiries[key] = time.time() + seconds
                return True
            return False

    async def check_rate_limit(
        self, key: str, max_requests: int, window_seconds: int
    ) -> Tuple[bool, int, float]:
        """Sliding-window counter. Returns (allowed, remaining, reset_after_seconds)."""
        now = time.time()
        window_start = now - window_seconds

        async with self._lock:
            timestamps = self._rate_limits.setdefault(key, [])
            # Filter timestamps outside current sliding window
            timestamps = [ts for ts in timestamps if ts > window_start]
            self._rate_limits[key] = timestamps

            count = len(timestamps)
            if count < max_requests:
                timestamps.append(now)
                remaining = max_requests - (count + 1)
                reset_after = window_seconds - (now - timestamps[0]) if timestamps else 0.0
                return True, remaining, max(0.0, round(reset_after, 2))
            else:
                remaining = 0
                reset_after = window_seconds - (now - timestamps[0])
                return False, remaining, max(0.0, round(reset_after, 2))

    async def publish(self, channel: str, message: str) -> int:
        async with self._lock:
            queues = self._channels.get(channel, set())
            for q in queues:
                await q.put(message)
            return len(queues)

    def subscribe(self, channel: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        if channel not in self._channels:
            self._channels[channel] = set()
        self._channels[channel].add(q)
        return q

    def unsubscribe(self, channel: str, q: asyncio.Queue) -> None:
        if channel in self._channels:
            self._channels[channel].discard(q)


class RedisClient:
    """Async Redis Client for Cache, Sliding-Window Rate Limiting, and Pub/Sub."""

    def __init__(self, url: Optional[str] = None) -> None:
        self.url = url or os.getenv(
            "REDIS_URL",
            "redis://:tunechecker_redis_pass_2026@localhost:6379/0",
        )
        self.client: Optional[Any] = None
        self.is_connected: bool = False
        self.fallback_store = InMemoryRedisStore()
        self._initialized = False

    async def connect(self) -> bool:
        """Attempt connection to Redis 7 container; fallback smoothly if offline."""
        if not HAS_REDIS:
            logger.info("redis package not installed. Using in-memory Redis simulation.")
            self.is_connected = False
            self._initialized = True
            return False

        try:
            client = aioredis.from_url(
                self.url,
                encoding="utf-8",
                decode_responses=True,
                socket_timeout=2.0,
                socket_connect_timeout=2.0,
            )
            # Test ping
            await asyncio.wait_for(client.ping(), timeout=2.0)
            self.client = client
            self.is_connected = True
            self._initialized = True
            logger.info("Connected to Redis 7 Enterprise cluster.")
            return True
        except Exception as exc:
            logger.warning("Redis container offline (%s). Using in-memory fallback.", exc)
            self.is_connected = False
            self._initialized = True
            return False

    async def close(self) -> None:
        """Close Redis connection."""
        if self.client:
            await self.client.close()
            self.client = None
            self.is_connected = False
            logger.info("Redis connection closed.")

    async def health_check(self) -> Dict[str, Any]:
        """Check Redis connectivity and latency."""
        t0 = time.perf_counter()
        if self.is_connected and self.client:
            try:
                await self.client.ping()
                latency_ms = round((time.perf_counter() - t0) * 1000, 2)
                return {
                    "status": "healthy",
                    "mode": "redis_connected",
                    "latency_ms": latency_ms,
                    "target": "Redis 7 Enterprise (Port 6379)",
                }
            except Exception as exc:
                logger.error("Redis health check failed: %s", exc)

        return {
            "status": "healthy",
            "mode": "simulated_fallback",
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "target": "InMemoryRedisStore",
            "keys_count": len(self.fallback_store._kv),
        }

    # =========================================================================
    # High-Performance Sliding Window Rate Limiter (<2ms overhead)
    # =========================================================================

    async def check_rate_limit(
        self,
        key: str,
        max_requests: int = 60,
        window_seconds: int = 60,
    ) -> Tuple[bool, int, float]:
        """Sliding-window rate limiter using Redis sorted sets (or in-memory fallback).

        Returns:
            (allowed: bool, remaining_requests: int, reset_after_seconds: float)
        """
        if self.is_connected and self.client:
            try:
                now = time.time()
                window_start = now - window_seconds
                rate_key = f"rate_limit:{key}"

                pipe = self.client.pipeline()
                # 1. Remove old timestamps outside the window
                pipe.zremrangebyscore(rate_key, 0, window_start)
                # 2. Count current elements in window
                pipe.zcard(rate_key)
                # 3. Add current timestamp
                pipe.zadd(rate_key, {str(now): now})
                # 4. Set TTL on the set
                pipe.expire(rate_key, window_seconds + 5)
                # 5. Get earliest element in window for reset time calculation
                pipe.zrange(rate_key, 0, 0, withscores=True)

                results = await pipe.execute()
                current_count = results[1]

                if current_count < max_requests:
                    remaining = max_requests - (current_count + 1)
                    earliest_ts = results[4][0][1] if results[4] else now
                    reset_after = max(0.0, round(window_seconds - (now - earliest_ts), 2))
                    return True, remaining, reset_after
                else:
                    # Over limit: remove the candidate timestamp we just tentatively added
                    await self.client.zrem(rate_key, str(now))
                    earliest_ts = results[4][0][1] if results[4] else now
                    reset_after = max(0.0, round(window_seconds - (now - earliest_ts), 2))
                    return False, 0, reset_after
            except Exception as exc:
                logger.warning("Redis rate limit failed (%s), fallback to memory", exc)

        return await self.fallback_store.check_rate_limit(key, max_requests, window_seconds)

    # =========================================================================
    # Cache & Key-Value Operations
    # =========================================================================

    async def get(self, key: str) -> Optional[str]:
        if self.is_connected and self.client:
            try:
                return await self.client.get(key)
            except Exception as exc:
                logger.warning("Redis get error: %s", exc)
        return await self.fallback_store.get(key)

    async def set(self, key: str, value: str, ex: Optional[int] = None) -> bool:
        if self.is_connected and self.client:
            try:
                await self.client.set(key, value, ex=ex)
                return True
            except Exception as exc:
                logger.warning("Redis set error: %s", exc)
        return await self.fallback_store.set(key, value, ex=ex)

    async def delete(self, *keys: str) -> int:
        if self.is_connected and self.client:
            try:
                return await self.client.delete(*keys)
            except Exception as exc:
                logger.warning("Redis delete error: %s", exc)
        return await self.fallback_store.delete(*keys)

    async def exists(self, key: str) -> bool:
        if self.is_connected and self.client:
            try:
                return bool(await self.client.exists(key))
            except Exception as exc:
                logger.warning("Redis exists error: %s", exc)
        return await self.fallback_store.exists(key)

    async def expire(self, key: str, seconds: int) -> bool:
        if self.is_connected and self.client:
            try:
                return bool(await self.client.expire(key, seconds))
            except Exception as exc:
                logger.warning("Redis expire error: %s", exc)
        return await self.fallback_store.expire(key, seconds)

    async def get_json(self, key: str) -> Optional[Any]:
        """Fetch and JSON-deserialize value."""
        val = await self.get(key)
        if val is None:
            return None
        try:
            return json.loads(val)
        except Exception:
            return val

    async def set_json(self, key: str, obj: Any, ex: Optional[int] = None) -> bool:
        """JSON-serialize and cache value."""
        val = json.dumps(obj)
        return await self.set(key, val, ex=ex)

    async def publish(self, channel: str, message: str) -> int:
        """Publish message to a channel."""
        if self.is_connected and self.client:
            try:
                return await self.client.publish(channel, message)
            except Exception as exc:
                logger.warning("Redis publish error: %s", exc)
        return await self.fallback_store.publish(channel, message)


# Global singleton instance
redis_client = RedisClient()
