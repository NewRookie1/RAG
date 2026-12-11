"""Thread-safe FAISS vector store with on-disk persistence.

Embeddings are kept as a NumPy matrix alongside the chunk metadata, so
documents can be deleted and the index rebuilt (FAISS ``IndexFlatIP``
itself does not support removal). State is written atomically to
``data/index/`` (``meta.json`` + ``embeddings.npy`` + ``index.faiss``)
and reloaded on startup — uploaded PDFs survive API restarts, unlike
the original in-memory-only prototype.
"""

from __future__ import annotations

import json
import logging
import threading
from dataclasses import asdict
from pathlib import Path

import faiss
import numpy as np

from app.rag.models import Chunk, DocumentRecord, ScoredChunk

logger = logging.getLogger(__name__)


class VectorStore:
    def __init__(self, index_dir: Path) -> None:
        self._index_dir = Path(index_dir)
        self._lock = threading.RLock()
        self._chunks: list[Chunk] = []
        self._documents: dict[str, DocumentRecord] = {}
        self._embeddings: np.ndarray | None = None  # shape (n_chunks, dim), L2-normalized
        self._index: faiss.IndexFlatIP | None = None

    # -- persistence -----------------------------------------------------

    @property
    def _meta_path(self) -> Path:
        return self._index_dir / "meta.json"

    @property
    def _embeddings_path(self) -> Path:
        return self._index_dir / "embeddings.npy"

    @property
    def _faiss_path(self) -> Path:
        return self._index_dir / "index.faiss"

    def load(self) -> None:
        """Restore chunks/documents/embeddings from disk, if present."""
        with self._lock:
            if not self._meta_path.exists() or not self._embeddings_path.exists():
                logger.info("No persisted index found at %s; starting empty.", self._index_dir)
                return
            try:
                meta = json.loads(self._meta_path.read_text(encoding="utf-8"))
                self._chunks = [Chunk(**c) for c in meta["chunks"]]
                self._documents = {
                    doc_id: DocumentRecord.from_meta(m)
                    for doc_id, m in meta["documents"].items()
                }
                self._embeddings = np.load(self._embeddings_path)
                self._rebuild_index()
                logger.info(
                    "Loaded persisted index: %d documents, %d chunks.",
                    len(self._documents),
                    len(self._chunks),
                )
            except Exception:
                logger.exception("Failed to load persisted index; starting empty.")
                self._chunks, self._documents = [], {}
                self._embeddings, self._index = None, None

    def _save_locked(self) -> None:
        self._index_dir.mkdir(parents=True, exist_ok=True)
        meta = {
            "chunks": [asdict(c) for c in self._chunks],
            "documents": {doc_id: doc.to_meta() for doc_id, doc in self._documents.items()},
        }
        tmp_meta = self._meta_path.with_suffix(".json.tmp")
        tmp_meta.write_text(json.dumps(meta, indent=2), encoding="utf-8")
        tmp_meta.replace(self._meta_path)

        if self._embeddings is not None and len(self._embeddings):
            # NOTE: must end in .npy or np.save() appends another .npy suffix.
            tmp_emb = self._index_dir / "embeddings.tmp.npy"
            np.save(tmp_emb, self._embeddings)
            tmp_emb.replace(self._embeddings_path)
            if self._index is not None:
                tmp_faiss = self._faiss_path.with_suffix(".faiss.tmp")
                faiss.write_index(self._index, str(tmp_faiss))
                tmp_faiss.replace(self._faiss_path)

    # -- index -----------------------------------------------------------

    def _rebuild_index(self) -> None:
        self._index = None
        if self._embeddings is None or len(self._embeddings) == 0:
            return
        self._index = faiss.IndexFlatIP(self._embeddings.shape[1])
        self._index.add(self._embeddings)

    # -- operations ------------------------------------------------------

    @property
    def chunk_count(self) -> int:
        with self._lock:
            return len(self._chunks)

    @property
    def next_chunk_id(self) -> int:
        with self._lock:
            return max((c.id for c in self._chunks), default=-1) + 1

    def list_documents(self) -> list[DocumentRecord]:
        with self._lock:
            docs = list(self._documents.values())
        return sorted(docs, key=lambda d: d.uploaded_at)

    def add_document(
        self,
        document: DocumentRecord,
        chunks: list[Chunk],
        embeddings: np.ndarray,
    ) -> None:
        """Append a document's chunks/embeddings and persist. Embeddings are
        L2-normalized here so inner product == cosine similarity."""
        if embeddings.shape[0] != len(chunks):
            raise ValueError("Embedding count does not match chunk count.")
        normalized = np.array(embeddings, dtype="float32", copy=True)
        if len(normalized):
            faiss.normalize_L2(normalized)

        with self._lock:
            if (
                self._embeddings is not None
                and len(self._embeddings)
                and normalized.shape[1] != self._embeddings.shape[1]
            ):
                raise ValueError(
                    "Embedding dimension mismatch with the existing index. "
                    "Delete existing documents or clear data/index."
                )
            self._documents[document.id] = document
            self._chunks.extend(chunks)
            self._embeddings = (
                normalized
                if self._embeddings is None or len(self._embeddings) == 0
                else np.vstack([self._embeddings, normalized])
            )
            self._rebuild_index()
            self._save_locked()

    def remove_document(self, document_id: str) -> DocumentRecord | None:
        with self._lock:
            document = self._documents.pop(document_id, None)
            if document is None:
                return None
            keep = [i for i, c in enumerate(self._chunks) if c.document_id != document_id]
            self._chunks = [self._chunks[i] for i in keep]
            if self._embeddings is not None and len(self._embeddings):
                self._embeddings = self._embeddings[keep] if keep else None
            self._rebuild_index()
            self._save_locked()
            return document

    def search(self, query_embedding: np.ndarray, top_k: int) -> list[ScoredChunk]:
        with self._lock:
            if self._index is None or not self._chunks:
                return []
            query = np.array(query_embedding, dtype="float32", copy=True).reshape(1, -1)
            faiss.normalize_L2(query)
            scores, indices = self._index.search(query, min(top_k, len(self._chunks)))
            results: list[ScoredChunk] = []
            for score, idx in zip(scores[0], indices[0]):
                if idx == -1 or idx >= len(self._chunks):
                    continue
                results.append(ScoredChunk(chunk=self._chunks[int(idx)], score=float(score)))
            return results
