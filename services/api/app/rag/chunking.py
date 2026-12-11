"""PDF text extraction and chunking (pure functions, no API calls)."""

from __future__ import annotations

from pathlib import Path

from pypdf import PdfReader

from app.rag.models import Chunk, PageText


def load_pdf(file_path: str | Path, source_name: str | None = None) -> list[PageText]:
    """Extract text page-by-page. Empty/whitespace-only pages are skipped."""
    path = Path(file_path)
    try:
        reader = PdfReader(str(path))
    except Exception as exc:  # corrupt or non-PDF file
        raise ValueError(f"Could not read PDF '{path.name}': {exc}") from exc

    pages: list[PageText] = []
    for page_number, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            pages.append(
                PageText(
                    source=source_name or path.name,
                    page=page_number,
                    text=text,
                )
            )
    return pages


def chunk_pages(
    pages: list[PageText],
    *,
    document_id: str,
    first_chunk_id: int = 0,
    chunk_size_words: int = 150,
    overlap_words: int = 30,
) -> list[Chunk]:
    """Split page text into overlapping word-windows.

    Chunking is per page (a chunk never spans two pages), matching the
    original prototype so citations always point at exactly one page.
    """
    if chunk_size_words < 1:
        raise ValueError("chunk_size_words must be >= 1")
    if not 0 <= overlap_words < chunk_size_words:
        raise ValueError("overlap_words must be >= 0 and < chunk_size_words")

    chunks: list[Chunk] = []
    chunk_id = first_chunk_id
    for page in pages:
        words = page.text.split()
        start = 0
        while start < len(words):
            end = start + chunk_size_words
            chunks.append(
                Chunk(
                    id=chunk_id,
                    text=" ".join(words[start:end]),
                    source=page.source,
                    page=page.page,
                    document_id=document_id,
                )
            )
            chunk_id += 1
            if end >= len(words):
                break
            start = end - overlap_words
    return chunks
