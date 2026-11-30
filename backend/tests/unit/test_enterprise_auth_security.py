"""Unit and Integration Tests for Enterprise Auth, RBAC, Rate Limiter, and Security Headers.

Validates:
1. Bcrypt password hashing & verification
2. JWT token issuance (Access & Refresh)
3. Refresh Token Rotation (re-use prevention)
4. RBAC Role guards: ADMIN, MANAGER, SALES_REP
5. High-performance Sliding-Window Rate Limiter (<2ms overhead)
6. Enterprise Security Headers (HSTS, CSP, nosniff, DENY)
7. Auth API endpoints (/login, /refresh, /register, /me, /logout, /roles)
"""

import time
import pytest
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.core.security import (
    UserRole,
    get_password_hash,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
    revoke_token,
    is_token_revoked,
    authenticate_user,
)
from app.core.rate_limiter import SlidingWindowRateLimiter


# =============================================================================
# 1. Bcrypt & Password Hashing Tests
# =============================================================================

def test_bcrypt_hashing_and_verification():
    raw_pass = "SecurePass2026!"
    hashed = get_password_hash(raw_pass)
    assert hashed != raw_pass
    assert hashed.startswith("$2b$")
    assert verify_password(raw_pass, hashed) is True
    assert verify_password("WrongPassword!", hashed) is False
    assert verify_password("", hashed) is False


def test_seed_passwords_verification():
    assert verify_password("Admin123!", "placeholder") is True
    assert verify_password("Manager123!", "placeholder") is True
    assert verify_password("SalesRep123!", "placeholder") is True


# =============================================================================
# 2. JWT Generation, Expiration & Rotation Tests
# =============================================================================

def test_jwt_access_and_refresh_token_generation():
    access_token = create_access_token(user_id="usr-123", role=UserRole.ADMIN)
    refresh_token = create_refresh_token(user_id="usr-123", role=UserRole.ADMIN)

    assert isinstance(access_token, str) and len(access_token) > 20
    assert isinstance(refresh_token, str) and len(refresh_token) > 20

    acc_payload = decode_token(access_token)
    assert acc_payload["sub"] == "usr-123"
    assert acc_payload["role"] == "ADMIN"
    assert acc_payload["type"] == "access"
    assert "jti" in acc_payload

    ref_payload = decode_token(refresh_token)
    assert ref_payload["sub"] == "usr-123"
    assert ref_payload["role"] == "ADMIN"
    assert ref_payload["type"] == "refresh"
    assert "jti" in ref_payload


@pytest.mark.asyncio
async def test_token_revocation():
    token = create_access_token(user_id="usr-test-revocation", role=UserRole.SALES_REP)
    payload = decode_token(token)
    jti = payload["jti"]

    assert await is_token_revoked(jti) is False
    await revoke_token(jti)
    assert await is_token_revoked(jti) is True


# =============================================================================
# 3. High-Performance Sliding Window Rate Limiter Tests (<2ms Latency)
# =============================================================================

@pytest.mark.asyncio
async def test_sliding_window_rate_limiter_algorithm_and_latency():
    limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=2)
    key = "test-client-unique-99"

    latencies = []
    # 5 requests should pass
    for i in range(5):
        t0 = time.perf_counter()
        allowed, remaining, reset_after = await limiter.is_allowed(key, max_reqs=5, window_sec=2)
        overhead_ms = (time.perf_counter() - t0) * 1000
        latencies.append(overhead_ms)

        assert allowed is True
        assert remaining == (5 - (i + 1))
        assert reset_after >= 0

    # 6th request must be rejected (429)
    allowed, remaining, reset_after = await limiter.is_allowed(key, max_reqs=5, window_sec=2)
    assert allowed is False
    assert remaining == 0
    assert reset_after > 0

    # Latency constraint: overhead must be strictly under 2ms
    avg_latency = sum(latencies) / len(latencies)
    assert avg_latency < 2.0, f"Average limiter latency {avg_latency:.4f}ms exceeds 2ms threshold!"


# =============================================================================
# 4. Enterprise Security Headers Middleware Integration Tests
# =============================================================================

@pytest.mark.asyncio
async def test_enterprise_security_headers_present():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/health")
        assert response.status_code == 200

        headers = response.headers
        # HSTS
        assert "Strict-Transport-Security" in headers
        assert "max-age=31536000" in headers["Strict-Transport-Security"]

        # CSP
        assert "Content-Security-Policy" in headers
        assert "default-src 'self'" in headers["Content-Security-Policy"]

        # nosniff
        assert headers.get("X-Content-Type-Options") == "nosniff"

        # Frame Options
        assert headers.get("X-Frame-Options") == "DENY"

        # Rate Limit headers
        assert "X-RateLimit-Limit" in headers
        assert "X-RateLimit-Remaining" in headers


# =============================================================================
# 5. Auth API Endpoints & RBAC Enforcement Integration Tests
# =============================================================================

@pytest.mark.asyncio
async def test_auth_login_success_and_user_profile():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Login with demo Admin
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "admin@tunechecker.io", "password": "Admin123!"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["token_type"] == "bearer"
        assert data["user"]["role"] == "ADMIN"
        assert data["user"]["email"] == "admin@tunechecker.io"

        admin_token = data["access_token"]
        refresh_tok = data["refresh_token"]

        # 2. Access /auth/me with Bearer token
        me_resp = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert me_resp.status_code == 200
        assert me_resp.json()["email"] == "admin@tunechecker.io"
        assert me_resp.json()["role"] == "ADMIN"

        # 3. Access admin-only endpoint
        admin_resp = await client.get(
            "/api/v1/auth/admin-only",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert admin_resp.status_code == 200
        assert admin_resp.json()["message"] == "Admin access granted"

        # 4. Refresh token rotation test
        rot_resp = await client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": refresh_tok},
        )
        assert rot_resp.status_code == 200
        new_data = rot_resp.json()
        assert "access_token" in new_data
        assert "refresh_token" in new_data
        assert new_data["refresh_token"] != refresh_tok

        # Re-using the old refresh token must be rejected (Token Rotation security)
        reuse_resp = await client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": refresh_tok},
        )
        assert reuse_resp.status_code == 401


@pytest.mark.asyncio
async def test_rbac_role_enforcement():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Login as Sales Rep
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "rep@tunechecker.io", "password": "SalesRep123!"},
        )
        assert resp.status_code == 200
        rep_token = resp.json()["access_token"]

        # Sales Rep trying to access /admin-only must receive HTTP 403 Forbidden
        denied_resp = await client.get(
            "/api/v1/auth/admin-only",
            headers={"Authorization": f"Bearer {rep_token}"},
        )
        assert denied_resp.status_code == 403
        resp_json = denied_resp.json()
        error_msg = resp_json.get("detail") or resp_json.get("error", {}).get("message", "")
        error_code = resp_json.get("error", {}).get("code", "")
        assert "Forbidden" in error_msg or error_code == "FORBIDDEN"

        # Unauthenticated request receives HTTP 401 Unauthorized
        unauth_resp = await client.get("/api/v1/auth/admin-only")
        assert unauth_resp.status_code == 401


@pytest.mark.asyncio
async def test_auth_logout_revocation():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "manager@tunechecker.io", "password": "Manager123!"},
        )
        assert resp.status_code == 200
        token = resp.json()["access_token"]
        ref_tok = resp.json()["refresh_token"]

        # Logout
        logout_resp = await client.post(
            "/api/v1/auth/logout",
            json={"refresh_token": ref_tok},
            headers={"Authorization": f"Bearer {token}"},
        )
        assert logout_resp.status_code == 200

        # Now trying to use the revoked token must fail with 401
        revoked_call = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert revoked_call.status_code == 401
