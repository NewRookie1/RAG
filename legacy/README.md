# Legacy prototype (preserved as-is)

This folder contains the **original** project before the monorepo redesign:

| File | What it was |
| --- | --- |
| `MinorProject.ipynb` | 16-cell exploration notebook: `load_pdf` → `chunk_pages` → `embed_texts` → `build_vector_index` → `retrieve_relevant_chunks` → `build_prompt` → `ask` |
| `original-backend/main.py` | 41-line FastAPI app with `/upload` and `/ask` |
| `original-backend/rag_engine.py` | 156-line pipeline with module-level globals (`all_chunks`, `vector_index`, `chat_history`) — in-memory only, lost on restart |

The production code lives in [`apps/web`](../apps/web) and
[`services/api`](../services/api). The legacy `/upload` and `/ask` routes
are still served by the new API for compatibility.

> ⚠️ The notebook contained a **live Google API key in plain text**; it has
> been redacted here. Revoke that key in Google AI Studio — anything ever
> pasted into a notebook, chat or screenshot should be considered leaked.
