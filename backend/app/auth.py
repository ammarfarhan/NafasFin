"""Autentikasi FastAPI: verifikasi JWT yang diterbitkan Better Auth (plugin jwt)."""

from __future__ import annotations

import os
from typing import Optional

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from .database import claim_legacy_data

_bearer = HTTPBearer(auto_error=False)
_jwks_client: Optional[PyJWKClient] = None


def _auth_base_url() -> str:
    return os.getenv("BETTER_AUTH_URL", "http://localhost:3000").rstrip("/")


def _get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        jwks_url = os.getenv("BETTER_AUTH_JWKS_URL", "http://127.0.0.1:3000/api/auth/jwks")
        _jwks_client = PyJWKClient(jwks_url, cache_keys=True, lifespan=3600)
    return _jwks_client


def get_current_user_id(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
) -> str:
    """Kembalikan user_id (claim `sub`) dari JWT, atau 401 jika tidak valid."""
    if credentials is None:
        raise HTTPException(status_code=401, detail="Belum login.")

    token = credentials.credentials
    try:
        try:
            signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
        except jwt.PyJWKClientError:
            # Kunci mungkin dirotasi: buang cache JWKS lalu coba sekali lagi
            global _jwks_client
            _jwks_client = None
            signing_key = _get_jwks_client().get_signing_key_from_jwt(token)
        base = _auth_base_url()
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["EdDSA", "RS256", "ES256"],
            issuer=base,
            audience=base,
            options={"require": ["exp", "sub"]},
        )
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Token tidak valid atau kedaluwarsa.") from exc

    user_id = payload.get("sub") or payload.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token tidak memuat identitas user.")

    claim_legacy_data(str(user_id))
    return str(user_id)
