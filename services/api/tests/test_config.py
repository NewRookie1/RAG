from app.core.config import Settings


def _isolated(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)


def test_cors_origins_plain_url_env(monkeypatch):
    # Regression (Render crash): a plain comma-separated URL in the env var
    # must not be JSON-decoded by pydantic-settings.
    _isolated(monkeypatch)
    monkeypatch.setenv("CORS_ORIGINS", "https://seekwelled.vercel.app")
    assert Settings(_env_file=None).cors_origins == ["https://seekwelled.vercel.app"]


def test_cors_origins_comma_separated_env(monkeypatch):
    _isolated(monkeypatch)
    monkeypatch.setenv(
        "CORS_ORIGINS", "https://a.example.com, https://b.example.com"
    )
    assert Settings(_env_file=None).cors_origins == [
        "https://a.example.com",
        "https://b.example.com",
    ]


def test_cors_origins_json_array_env(monkeypatch):
    _isolated(monkeypatch)
    monkeypatch.setenv("CORS_ORIGINS", '["https://a.example.com"]')
    assert Settings(_env_file=None).cors_origins == ["https://a.example.com"]
