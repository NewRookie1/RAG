"""Plain data models for the RAG pipeline (no I/O, easily testable)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


@dataclass
class PageText:
    """Text extracted from a single PDF page."""

    source: str
    page: int
    text: str


@dataclass
class Chunk:
    """One retrievable text block, tied to its document and page."""

    id: int
    text: str
    source: str
    page: int
    document_id: str


@dataclass
class ScoredChunk:
    chunk: Chunk
    score: float


@dataclass
class DocumentRecord:
    id: str
    filename: str
    stored_filename: str
    size_bytes: int
    pages: int
    chunks: int
    uploaded_at: datetime = field(default_factory=utcnow)

    def to_meta(self) -> dict:
        return {
            "id": self.id,
            "filename": self.filename,
            "stored_filename": self.stored_filename,
            "size_bytes": self.size_bytes,
            "pages": self.pages,
            "chunks": self.chunks,
            "uploaded_at": self.uploaded_at.isoformat(),
        }

    @classmethod
    def from_meta(cls, meta: dict) -> "DocumentRecord":
        return cls(
            id=meta["id"],
            filename=meta["filename"],
            stored_filename=meta["stored_filename"],
            size_bytes=int(meta["size_bytes"]),
            pages=int(meta["pages"]),
            chunks=int(meta["chunks"]),
            uploaded_at=datetime.fromisoformat(meta["uploaded_at"]),
        )
