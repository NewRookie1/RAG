"""Gemini embeddings, batched: 32 texts per ``embed_content`` request
(sequential per-text calls made a 32-chunk upload take ~30+ round-trips)."""

from __future__ import annotations

import logging
import time

import numpy as np

from app.core.config import Settings

logger = logging.getLogger(__name__)

EMBED_BATCH_SIZE = 32


class EmbeddingService:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._configured = False

    @property
    def is_configured(self) -> bool:
        return self._settings.gemini_configured

    def _ensure_client(self) -> None:
        if self._configured:
            return
        if not self.is_configured:
            raise RuntimeError(
                "GEMINI_API_KEY is not configured. Copy .env.example to .env "
                "and set your Gemini API key."
            )
        import google.generativeai as genai

        genai.configure(api_key=self._settings.gemini_api_key.get_secret_value())
        self._configured = True

    def embed_texts(
        self,
        texts: list[str],
        task_type: str = "retrieval_document",
    ) -> np.ndarray:
        """Return a float32 array of shape ``(len(texts), dim)`` (unnormalized).

        Texts are embedded in batches of ``EMBED_BATCH_SIZE`` per API call;
        a failed batch falls back to one call per text so behaviour matches
        the original prototype on any API quirk.
        """
        if not texts:
            return np.empty((0, 0), dtype="float32")
        self._ensure_client()

        import google.generativeai as genai

        def embed_one(text: str) -> list[float]:
            result = genai.embed_content(
                model=self._settings.embed_model_name,
                content=text,
                task_type=task_type,
            )
            return [float(x) for x in result["embedding"]]

        def embed_batch(batch: list[str]) -> list[list[float]]:
            result = genai.embed_content(
                model=self._settings.embed_model_name,
                content=batch,
                task_type=task_type,
            )
            embeddings = result["embedding"]
            # A single text returns a flat list[float]; a batch returns
            # list[list[float]]. Normalise both to list-of-vectors.
            if embeddings and isinstance(embeddings[0], (int, float)):
                return [[float(x) for x in embeddings]]
            vectors = [[float(x) for x in vec] for vec in embeddings]
            if len(vectors) != len(batch):
                raise ValueError(
                    f"Batch embedding returned {len(vectors)} vectors for {len(batch)} texts."
                )
            return vectors

        vectors: list[list[float]] = []
        started = time.perf_counter()
        calls = 0
        for start in range(0, len(texts), EMBED_BATCH_SIZE):
            batch = texts[start : start + EMBED_BATCH_SIZE]
            calls += 1
            try:
                vectors.extend(embed_batch(batch))
            except Exception:
                logger.warning(
                    "Batch embedding failed for %d texts; falling back to per-text calls.",
                    len(batch),
                    exc_info=True,
                )
                vectors.extend(embed_one(text) for text in batch)
                calls += len(batch) - 1
        logger.info(
            "Embedded %d texts in %d API call(s) (%.1fs).",
            len(texts),
            calls,
            time.perf_counter() - started,
        )
        return np.array(vectors, dtype="float32")
