# Seekwell — Next.js + Python RAG

A study assistant that answers questions **only from your uploaded PDFs**, with
page-level citations. Monorepo layout: Next.js 16 frontend, FastAPI RAG
service, Gemini embeddings/generation, FAISS vector search.

```
RAG_Original/
├── apps/
│   └── web/                 # Next.js 16 (App Router, React 19, Tailwind v4)
├── services/
│   └── api/                 # FastAPI + pypdf + Gemini + FAISS (pytest)
├── legacy/                  # Original prototype (notebook + 2-file backend)
└── docker-compose.yml       # Run both containers with one command
```

## Architecture

```
┌───────────────────────────┐         ┌───────────────────────────────────────┐
│  apps/web  (Next.js 16)   │         │  services/api  (FastAPI)              │
│                           │  HTTP   │                                       │
│  Workspace (client)       │ ──────► │  /api/v1/documents   upload PDF       │
│   ├─ Document library     │  JSON   │  /api/v1/chat/ask    ask question     │
│   ├─ Chat + citations     │ ◄────── │  /api/v1/health      status           │
│   └─ API health banners   │         │        │                              │
└───────────────────────────┘         │        ▼                              │
                                      │  RagService (ingest / ask / sessions) │
                                      │   ├─ pypdf        extract text        │
                                      │   ├─ chunking     overlapping words   │
                                      │   ├─ Gemini       embed + generate    │
                                      │   └─ FAISS        search, persisted   │
                                      │        to data/index/ (survives       │
                                      │        restarts)                     │
                                      └───────────────────────────────────────┘
```

## Quick start (two terminals)

**1. API**

```bash
cd services/api
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
copy .env.example .env          # set GEMINI_API_KEY=your-key
uvicorn app.main:app --reload --port 8000
```

**2. Web**

```bash
cd apps/web
npm install
npm run dev                     # http://localhost:3000
```

Upload a PDF, then ask questions. The UI shows a banner if the API is down
or the Gemini key is missing (uploads/questions return `503` until it's set).

> **Security note:** the original notebook contained a live API key in plain
> text. It has been redacted from `legacy/MinorProject.ipynb` — **revoke that
> key** in Google AI Studio and use `.env` files (git-ignored) from now on.

## Docker

```bash
docker compose up --build
# web → http://localhost:3000   api → http://localhost:8000/docs
```

## Commands

| Where | Command | Purpose |
| --- | --- | --- |
| `services/api` | `pytest` | 15 tests, offline (no Gemini key needed) |
| `services/api` | `uvicorn app.main:app --reload` | Dev API with auto-reload |
| `apps/web` | `npm run dev` / `build` | Dev / production build |
| `apps/web` | `npm run lint` / `typecheck` | ESLint / `tsc --noEmit` |
| repo root | `docker compose up --build` | Full stack |

## API surface

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Status (`ok` / `degraded`) + doc/chunk counts |
| `GET` | `/api/v1/documents` | List indexed documents |
| `POST` | `/api/v1/documents` | Upload PDF (multipart `file`) → `201` |
| `DELETE` | `/api/v1/documents/{id}` | Remove document + chunks |
| `POST` | `/api/v1/chat/ask` | `{question, session_id?, top_k?}` → `{answer, sources[], session_id}` |
| `POST` | `/upload`, `/ask` | Legacy aliases from the original prototype |

Interactive docs: <http://localhost:8000/docs>

## What changed vs. the original

The original was `MinorProject.ipynb` (16 cells) + a 40-line `main.py` +
156-line `rag_engine.py` with module-level globals and an untouched
create-next-app template. The redesign keeps the **same pipeline**
(pypdf → word chunks 150/30 → Gemini embeddings → FAISS inner-product →
grounded prompt with citations) and adds:

- **Persistence** — FAISS index + metadata saved to `data/index/`,
  restored on startup (the prototype lost everything on restart).
- **Document management** — list/delete PDFs, upload validation
  (extension, magic bytes, size limit), per-document chunk counts.
- **Per-session chat** — bounded history keyed by `session_id` instead of
  one global `chat_history` shared by every visitor.
- **Proper API design** — versioned routes, Pydantic contracts, factory
  `create_app()`, CORS from config, health endpoint, `503` when the key
  is missing (API boots instead of crashing), legacy routes kept.
- **A real frontend** — document library, drag-and-drop upload with
  progress, chat with citation chips + typing indicator, health/degraded
  banners, `localStorage` conversation persistence, error/404 pages.
- **Tests** — pytest suite covering chunking, prompts, store persistence
  and API behavior; lint + typecheck + production build all pass.

See `apps/web/README.md` and `services/api/README.md` for details, and
`legacy/README.md` for the untouched prototype.
