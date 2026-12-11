"""Application settings, loaded from environment / ``.env`` (see ``.env.example``)."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Annotated

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

API_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Single source of truth for configuration. Never hard-code secrets."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "Seekwell API"
    app_version: str = "1.0.0"
    environment: str = "development"
    api_prefix: str = "/api/v1"

    # Comma-separated list in the environment, e.g. "http://localhost:3000,https://app.example.com"
    # NoDecode stops pydantic-settings from JSON-decoding the env var first
    # (a plain "https://..." value on Render otherwise crashes startup).
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )

    # Gemini (optional at import time: the API boots and reports `degraded`
    # on /health until a key is set, instead of crashing).
    gemini_api_key: SecretStr | None = Field(default=None, validation_alias="GEMINI_API_KEY")
    gen_model_name: str = "gemini-3.5-flash-lite"
    embed_model_name: str = "models/gemini-embedding-001"

    # RAG tuning (defaults preserve the original prototype's behaviour).
    chunk_size_words: int = 150
    chunk_overlap_words: int = 30
    default_top_k: int = 4
    max_history_turns: int = 6  # messages kept per chat session (3 exchanges)

    # Uploads / persistence.
    max_upload_mb: int = 25
    data_dir: Path = API_DIR / "data"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_cors(cls, value: object) -> object:
        if isinstance(value, str):
            text = value.strip()
            if not text:
                return []
            if text.startswith("["):
                try:
                    parsed = json.loads(text)
                except json.JSONDecodeError:
                    parsed = None
                if isinstance(parsed, list):
                    return [str(origin).strip() for origin in parsed if str(origin).strip()]
            return [origin.strip() for origin in text.split(",") if origin.strip()]
        if isinstance(value, (list, tuple, set)):
            return [str(origin).strip() for origin in value if str(origin).strip()]
        return value

    @field_validator("gemini_api_key", mode="before")
    @classmethod
    def _fallback_google_key(cls, value: object) -> object:
        # The original notebook used GOOGLE_API_KEY; accept either name.
        if not value:
            value = os.getenv("GOOGLE_API_KEY")
        return value

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.get_secret_value())

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def uploads_dir(self) -> Path:
        return self.data_dir / "uploads"

    @property
    def index_dir(self) -> Path:
        return self.data_dir / "index"

    def ensure_dirs(self) -> None:
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        self.index_dir.mkdir(parents=True, exist_ok=True)


def get_settings() -> Settings:
    return Settings()
