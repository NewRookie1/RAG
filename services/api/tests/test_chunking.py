import pytest

from app.rag.chunking import chunk_pages
from app.rag.models import PageText


def test_chunk_pages_overlap_and_page_boundaries():
    pages = [
        PageText(source="a.pdf", page=1, text=" ".join(f"w{i}" for i in range(10))),
        PageText(source="a.pdf", page=2, text="one two three"),
    ]
    chunks = chunk_pages(pages, document_id="doc1", chunk_size_words=4, overlap_words=1)

    # Page 1: windows start at 0,3,6 (chunk at 6 covers words 6-9, the tail) -> 3 chunks; page 2: 1 chunk.
    assert len(chunks) == 4
    assert chunks[0].text == "w0 w1 w2 w3"
    assert chunks[1].text == "w3 w4 w5 w6"  # 1-word overlap
    assert chunks[-1].page == 2
    assert chunks[-1].document_id == "doc1"
    assert [c.id for c in chunks] == list(range(4))


def test_chunk_pages_rejects_bad_overlap():
    with pytest.raises(ValueError):
        chunk_pages([], document_id="d", chunk_size_words=4, overlap_words=4)


def test_chunk_pages_empty_input():
    assert chunk_pages([], document_id="d") == []
