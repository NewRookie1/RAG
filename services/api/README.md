# Seekwell API (FastAPI + RAG)

Python RAG service: PDF upload → text extraction (pypdf) → overlapping chunks →
Gemini embeddings → FAISS index (persisted to disk) → grounded Gemini answers
with page citations.

## Run locally

```bash
cd services/api
python -m venv .venv
# Windows: .venv\Scripts\activate   |  macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt

cp .env.example .env        # set GEMINI_API_KEY=...
uvicorn app.main:app --reload --port 8000
```

Interactive API docs: <http://localhost:8000/docs>

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` and `/api/v1/health` | Service status (`degraded` until `GEMINI_API_KEY` is set) |
| `GET` | `/api/v1/documents` | List indexed documents |
| `POST` | `/api/v1/documents` | Upload a PDF (multipart `file`, max `MAX_UPLOAD_MB`) → `201` |
| `DELETE` | `/api/v1/documents/{id}` | Remove a document and its chunks |
| `POST` | `/api/v1/chat/ask` | `{question, session_id?, top_k?}` → `{answer, sources[], session_id}` |
| `POST` | `/upload`, `/ask` | Legacy aliases kept from the original prototype |

## Layout

```
app/
  main.py            # create_app() factory, lifespan, CORS, router wiring
  core/config.py     # pydantic-settings (env/.env) — no hard-coded secrets
  schemas.py         # request/response contracts shared with the frontend
  api/
    routes.py        # HTTP endpoints + upload validation
    deps.py          # get_rag_service / get_settings dependencies
  rag/
    models.py        # PageText, Chunk, DocumentRecord dataclasses
    chunking.py      # load_pdf + chunk_pages (pure, unit-tested)
    embeddings.py    # Gemini embed_content wrapper
    generator.py     # Gemini answer generation
    prompts.py       # grounded prompt + NOT_FOUND_MESSAGE (pure, unit-tested)
    store.py         # thread-safe FAISS store, persisted to data/index/
    service.py       # RagService: ingest / ask / sessions / health
tests/               # pytest — runs fully offline (no Gemini key needed)
data/                # uploads/ + index/  (git-ignored, created at runtime)
```

## Tests

```bash
pytest            # no API key required; the service is exercised in degraded mode
```

## Notes

- The index persists across restarts in `data/index/` (`meta.json`,
  `embeddings.npy`, `index.faiss`). Delete that folder to start clean.
- Chat history is kept in memory per `session_id` (bounded). It is not
  persisted across restarts — swap `RagService._sessions` for Redis/DB when
  you need multi-instance deployments.
- Known upstream caveat: `google-generativeai` is the legacy Gemini SDK
  (kept from the prototype). Migrating to `google-genai` is a drop-in
  follow-up behind `embeddings.py` / `generator.py`.
