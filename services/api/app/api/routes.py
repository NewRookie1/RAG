"""HTTP routes.

Canonical API (versioned): ``/api/v1/...``
Legacy aliases ``POST /upload`` and ``POST /ask`` are kept so the original
prototype's clients keep working during the migration.
"""

from __future__ import annotations

import logging
import uuid
from pathlib import Path

import anyio
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.api.deps import get_rag_service, get_settings
from app.core.config import Settings
from app.rag.service import RagService
from app.schemas import AskRequest, AskResponse, DocumentOut, HealthOut, UploadResponse

logger = logging.getLogger(__name__)

router = APIRouter()
legacy_router = APIRouter()


def _service_unavailable(exc: RuntimeError) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=str(exc),
    )


# -- health ----------------------------------------------------------------


@router.get("/health", response_model=HealthOut, tags=["health"])
def health(service: RagService = Depends(get_rag_service)) -> dict:
    return service.health()


# -- documents -------------------------------------------------------------


@router.get("/documents", response_model=list[DocumentOut], tags=["documents"])
def list_documents(service: RagService = Depends(get_rag_service)) -> list[DocumentOut]:
    return service.list_documents()


@router.post(
    "/documents",
    response_model=UploadResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["documents"],
)
async def upload_document(
    file: UploadFile = File(...),
    service: RagService = Depends(get_rag_service),
    settings: Settings = Depends(get_settings),
) -> UploadResponse:
    return await _ingest_upload(file, service, settings)


@router.delete(
    "/documents/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["documents"],
)
def delete_document(
    document_id: str,
    service: RagService = Depends(get_rag_service),
) -> None:
    if not service.delete_document(document_id):
        raise HTTPException(status_code=404, detail="Document not found.")


async def _ingest_upload(
    file: UploadFile, service: RagService, settings: Settings
) -> UploadResponse:
    filename = Path(file.filename or "").name or "document.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=422, detail="Only PDF files are supported.")

    if not service.is_configured:
        raise _service_unavailable(
            RuntimeError(
                "GEMINI_API_KEY is not configured. Copy .env.example to .env "
                "and set your Gemini API key."
            )
        )

    if file.size is not None and file.size > settings.max_upload_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {settings.max_upload_mb} MB upload limit.",
        )

    settings.ensure_dirs()
    stored_path = settings.uploads_dir / f"{uuid.uuid4().hex}.pdf"

    try:
        with stored_path.open("wb") as buffer:
            while chunk := await file.read(1024 * 1024):
                buffer.write(chunk)

        size_bytes = stored_path.stat().st_size
        if size_bytes > settings.max_upload_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds the {settings.max_upload_mb} MB upload limit.",
            )
        if size_bytes == 0:
            raise HTTPException(status_code=422, detail="Uploaded file is empty.")
        with stored_path.open("rb") as fh:
            if not fh.read(5).startswith(b"%PDF-"):
                raise HTTPException(status_code=422, detail="Uploaded file is not a valid PDF.")

        try:
            document = await anyio.to_thread.run_sync(
                service.ingest_pdf, stored_path, filename, size_bytes
            )
        except RuntimeError as exc:  # Gemini not configured
            raise _service_unavailable(exc) from exc
        except ValueError as exc:  # unreadable / text-less PDF
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        return UploadResponse(
            document=DocumentOut(
                id=document.id,
                filename=document.filename,
                pages=document.pages,
                chunks=document.chunks,
                size_bytes=document.size_bytes,
                uploaded_at=document.uploaded_at,
            ),
            chunks_added=document.chunks,
        )
    except HTTPException:
        stored_path.unlink(missing_ok=True)
        raise
    except Exception:
        stored_path.unlink(missing_ok=True)
        logger.exception("Upload failed for %s", filename)
        raise HTTPException(status_code=500, detail="Failed to process the uploaded PDF.") from None
    finally:
        await file.close()


# -- chat ------------------------------------------------------------------


@router.post("/chat/ask", response_model=AskResponse, tags=["chat"])
def ask(
    payload: AskRequest,
    service: RagService = Depends(get_rag_service),
) -> AskResponse:
    try:
        return service.ask(payload.question, payload.session_id, payload.top_k)
    except RuntimeError as exc:  # Gemini not configured
        raise _service_unavailable(exc) from exc


# -- legacy aliases (original prototype endpoints) --------------------------


@legacy_router.post("/upload", response_model=UploadResponse, tags=["legacy"])
async def legacy_upload(
    file: UploadFile = File(...),
    service: RagService = Depends(get_rag_service),
    settings: Settings = Depends(get_settings),
) -> UploadResponse:
    return await _ingest_upload(file, service, settings)


@legacy_router.post("/ask", response_model=AskResponse, tags=["legacy"])
def legacy_ask(
    payload: AskRequest,
    service: RagService = Depends(get_rag_service),
) -> AskResponse:
    return ask(payload, service)
