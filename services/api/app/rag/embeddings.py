"""Gemini embeddings. One ``embed_content`` call per text (as in the
prototype notebook) so the returned vector shape is unambiguous."""

from __future__ import annotations

import logging

import numpy as np

from app.core.config import Settings

logger = logging.getLogger(__name__)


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
        """Return a float32 array of shape ``(len(texts), dim)`` (unnormalized)."""
        if not texts:
            return np.empty((0, 0), dtype="float32")
        self._ensure_client()

        import google.generativeai as genai

        vectors: list[list[float]] = []
        for text in texts:
            result = genai.embed_content(
                model=self._settings.embed_model_name,
                content=text,
                task_type=task_type,
            )
            # embed_content returns {"embedding": [...]} for a single text.
            vectors.append([float(x) for x in result["embedding"]])
        return np.array(vectors, dtype="float32")
