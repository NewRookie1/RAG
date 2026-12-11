import sys
import types

from app.core.config import Settings
from app.rag.embeddings import EMBED_BATCH_SIZE, EmbeddingService


def _service_with_fake_genai(monkeypatch, fail_batches=False):
    calls = []
    state = {"next": 0}

    def fake_embed_content(model=None, content=None, task_type=None):
        calls.append(content)
        if isinstance(content, list):
            if fail_batches:
                raise RuntimeError("batch unsupported")
            out = []
            for text in content:
                out.append([float(state["next"]), float(len(text)), 0.0, 0.0])
                state["next"] += 1
            return {"embedding": out}
        vector = [float(state["next"]), float(len(content)), 0.0, 0.0]
        state["next"] += 1
        return {"embedding": vector}

    fake = types.SimpleNamespace(
        configure=lambda api_key=None: None,
        embed_content=fake_embed_content,
    )
    monkeypatch.setitem(sys.modules, "google.generativeai", fake)
    settings = Settings(_env_file=None, gemini_api_key="test-key")
    return EmbeddingService(settings), calls


def test_embed_texts_batches_calls(monkeypatch):
    service, calls = _service_with_fake_genai(monkeypatch)
    texts = [f"text-{i}" for i in range(70)]
    result = service.embed_texts(texts)
    batch_sizes = [len(c) for c in calls]
    assert batch_sizes == [EMBED_BATCH_SIZE, EMBED_BATCH_SIZE, 6]
    assert result.shape == (70, 4)
    # Order preserved: first component is the global text index.
    assert result[0, 0] == 0 and result[69, 0] == 69


def test_embed_texts_falls_back_to_per_text(monkeypatch):
    service, _calls = _service_with_fake_genai(monkeypatch, fail_batches=True)
    result = service.embed_texts(["alpha", "beta", "gamma"])
    assert result.shape == (3, 4)
    assert result[2, 0] == 2
