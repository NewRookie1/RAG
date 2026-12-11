import numpy as np

from app.rag.models import Chunk, DocumentRecord
from app.rag.store import VectorStore


def _doc(doc_id="d1"):
    return DocumentRecord(
        id=doc_id, filename=f"{doc_id}.pdf", stored_filename=f"{doc_id}.pdf",
        size_bytes=100, pages=1, chunks=2,
    )


def test_add_search_delete_and_persistence(tmp_path):
    store = VectorStore(tmp_path / "index")
    chunks = [
        Chunk(id=0, text="cats", source="a.pdf", page=1, document_id="d1"),
        Chunk(id=1, text="dogs", source="a.pdf", page=1, document_id="d1"),
    ]
    embeddings = np.array([[1.0, 0.0], [0.0, 1.0]], dtype="float32")
    store.add_document(_doc(), chunks, embeddings)
    assert store.chunk_count == 2
    assert len(store.list_documents()) == 1

    results = store.search(np.array([[1.0, 0.0]], dtype="float32"), top_k=1)
    assert results[0].chunk.text == "cats"
    assert abs(results[0].score - 1.0) < 1e-5

    # Reload from disk (simulates an API restart).
    reloaded = VectorStore(tmp_path / "index")
    reloaded.load()
    assert reloaded.chunk_count == 2
    assert reloaded.list_documents()[0].filename == "d1.pdf"

    removed = reloaded.remove_document("d1")
    assert removed is not None
    assert reloaded.chunk_count == 0
    assert reloaded.search(np.array([[1.0, 0.0]], dtype="float32"), top_k=1) == []
    assert reloaded.remove_document("missing") is None


def test_search_empty_store(tmp_path):
    store = VectorStore(tmp_path / "index")
    assert store.search(np.array([[1.0]], dtype="float32"), 4) == []
