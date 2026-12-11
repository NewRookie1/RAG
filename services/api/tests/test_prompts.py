from app.rag.models import Chunk, ScoredChunk
from app.rag.prompts import NOT_FOUND_MESSAGE, build_prompt
from app.schemas import ChatMessage


def _retrieved():
    return [
        ScoredChunk(
            chunk=Chunk(id=0, text="Photosynthesis converts sunlight into energy.",
                        source="bio.pdf", page=3, document_id="d1"),
            score=0.91,
        )
    ]


def test_prompt_contains_context_citation_rule_and_question():
    prompt = build_prompt("What is photosynthesis?", _retrieved())
    assert "[Source: bio.pdf, Page: 3]" in prompt
    assert "Photosynthesis converts sunlight into energy." in prompt
    assert NOT_FOUND_MESSAGE in prompt
    assert "does not explicitly define" in prompt
    assert "hardest idea in simple words" in prompt
    assert "GitHub-flavored Markdown table" in prompt
    assert "separator row" in prompt
    assert "does not label any idea as hardest" in prompt
    assert "do not use outside knowledge" in prompt
    assert "Question:\nWhat is photosynthesis?" in prompt


def test_prompt_includes_only_recent_history():
    history = [ChatMessage(role="user", content=f"q{i}") for i in range(10)]
    prompt = build_prompt("next?", _retrieved(), history, max_history_turns=2)
    assert "q9" in prompt and "q8" in prompt
    assert "q0" not in prompt
