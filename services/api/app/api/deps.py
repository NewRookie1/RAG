"""FastAPI dependencies: access the per-app RagService from route handlers."""

from __future__ import annotations

from fastapi import Request

from app.rag.service import RagService


def get_rag_service(request: Request) -> RagService:
    return request.app.state.rag_service


def get_settings(request: Request):
    return request.app.state.settings
