import numpy as np

from app.core.config import Settings
from app.rag.models import Chunk, ScoredChunk
from app.rag.prompts import NOT_FOUND_MESSAGE
from app.rag.service import RagService


class FakeStore:
    chunk_count = 1

    def search(self, query_embedding, top_k):
        return [
            ScoredChunk(
                chunk=Chunk(
                    id=0,
                    text="Photosynthesis converts sunlight into energy.",
                    source="bio.pdf",
                    page=3,
                    document_id="d1",
                ),
                score=0.91,
            )
        ]


class FakeEmbedder:
    def embed_texts(self, texts, task_type=None):
        return np.zeros((len(texts), 4), dtype="float32")


class FakeGenerator:
    def __init__(self, answer):
        self.answer = answer
        self.prompt = None

    def generate(self, prompt):
        self.prompt = prompt
        return self.answer


def _service(tmp_path, answer):
    settings = Settings(_env_file=None, data_dir=tmp_path / "data", gemini_api_key=None)
    generator = FakeGenerator(answer)
    service = RagService(settings, FakeStore(), FakeEmbedder(), generator)
    return service, generator


def test_not_found_answer_hides_sources(tmp_path):
    service, generator = _service(tmp_path, NOT_FOUND_MESSAGE)
    response = service.ask("What is AI?", "session-1", 4)
    assert response.answer == NOT_FOUND_MESSAGE
    assert response.sources == []
    assert "do not use outside knowledge" in generator.prompt


def test_grounded_answer_keeps_sources(tmp_path):
    service, _ = _service(tmp_path, "**Photosynthesis** converts sunlight into energy.")
    response = service.ask("What is photosynthesis?", "session-1", 4)
    assert len(response.sources) == 1
    assert response.sources[0].source == "bio.pdf"
    assert response.sources[0].page == 3
