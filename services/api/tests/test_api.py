from fastapi.testclient import TestClient

from app.main import create_app
from app.rag.prompts import NOT_FOUND_MESSAGE


def test_health_without_api_key_is_degraded_but_up(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["gemini_configured"] is False
    assert body["documents"] == 0
    assert body["chunks"] == 0
    # Unversioned alias works too.
    assert client.get("/health").status_code == 200


def test_documents_start_empty(client):
    response = client.get("/api/v1/documents")
    assert response.status_code == 200
    assert response.json() == []


def test_ask_with_no_documents_returns_not_found_without_llm(client):
    response = client.post(
        "/api/v1/chat/ask",
        json={"question": "What is photosynthesis?", "session_id": "test-session"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["answer"] == NOT_FOUND_MESSAGE
    assert body["sources"] == []
    assert body["session_id"] == "test-session"


def test_ask_validates_blank_question(client):
    response = client.post("/api/v1/chat/ask", json={"question": "   "})
    assert response.status_code == 422


def test_upload_rejects_non_pdf(client):
    response = client.post(
        "/api/v1/documents",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert response.status_code == 422


def test_upload_fake_pdf_returns_503_without_api_key(client):
    # Valid %PDF- magic, but no Gemini key configured in tests.
    fake_pdf = b"%PDF-1.4\n% fake test payload"
    response = client.post(
        "/api/v1/documents",
        files={"file": ("fake.pdf", fake_pdf, "application/pdf")},
    )
    assert response.status_code == 503
    # The rejected upload must not leave a document behind.
    assert client.get("/api/v1/documents").json() == []


def test_delete_missing_document_is_404(client):
    assert client.delete("/api/v1/documents/nope").status_code == 404


def test_legacy_ask_alias(client):
    response = client.post("/ask", json={"question": "anything?"})
    assert response.status_code == 200
    assert response.json()["answer"] == NOT_FOUND_MESSAGE


def test_cors_allows_any_localhost_port_in_dev(client):
    # Regression: Next.js dev falls back to 3001+ when 3000 is taken, and a
    # hard-coded origin list silently blocks the browser (curl still works).
    response = client.get("/api/v1/health", headers={"Origin": "http://localhost:3001"})
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3001"


def test_cors_strict_in_production(settings):
    production = settings.model_copy(
        update={"environment": "production", "cors_origins": ["https://app.example.com"]}
    )
    with TestClient(create_app(production)) as client:
        allowed = client.get(
            "/api/v1/health", headers={"Origin": "https://app.example.com"}
        )
        assert allowed.headers.get("access-control-allow-origin") == "https://app.example.com"
        blocked = client.get(
            "/api/v1/health", headers={"Origin": "http://localhost:3001"}
        )
        assert blocked.headers.get("access-control-allow-origin") is None
