"""Gemini text generation (answer synthesis from retrieved context)."""

from __future__ import annotations

import logging

from app.core.config import Settings

logger = logging.getLogger(__name__)


class AnswerGenerator:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._model = None

    @property
    def is_configured(self) -> bool:
        return self._settings.gemini_configured

    def _ensure_model(self):
        if self._model is not None:
            return self._model
        if not self.is_configured:
            raise RuntimeError(
                "GEMINI_API_KEY is not configured. Copy .env.example to .env "
                "and set your Gemini API key."
            )
        import google.generativeai as genai

        genai.configure(api_key=self._settings.gemini_api_key.get_secret_value())
        self._model = genai.GenerativeModel(self._settings.gen_model_name)
        return self._model

    def generate(self, prompt: str) -> str:
        model = self._ensure_model()
        response = model.generate_content(prompt)
        text = (getattr(response, "text", None) or "").strip()
        return text or "I couldn't generate an answer for that question."
