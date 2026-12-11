# Seekwell Web (Next.js)

Next.js 16 (App Router, React 19, Tailwind CSS v4) frontend for the
Seekwell RAG service in [`services/api`](../../services/api).

## Run locally

```bash
cd apps/web
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                  # http://localhost:3000
```

Start the API first (see the root README) — the UI polls
`GET /api/v1/health` and shows an offline/degraded banner until it responds.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint (eslint-config-next) |
| `npm run typecheck` | `tsc --noEmit` |

## Layout

```
src/
  app/
    layout.tsx       # Root layout, Geist fonts, metadata
    page.tsx         # Server Component -> <Workspace />
    globals.css      # Tailwind v4 theme tokens, scrollbars, dark mode
    error.tsx        # Route error boundary
    not-found.tsx    # 404 page
  components/
    workspace.tsx                # Page composition + status banners
    layout/app-header.tsx        # Brand + API health pill + docs link
    documents/upload-zone.tsx    # Drag-and-drop PDF upload w/ progress
    documents/document-list.tsx  # Library list, delete, metadata
    chat/chat-panel.tsx          # Chat header, empty state, suggestions
    chat/message-list.tsx        # Bubbles, source citations, typing dots
    chat/composer.tsx            # Input (Enter to send, Shift+Enter newline)
  hooks/use-workspace.ts         # All state: health, docs, uploads, chat, storage
  lib/api.ts                     # Typed FastAPI client (ApiError, upload progress)
  lib/types.ts                   # API contract types (mirror of schemas.py)
  lib/format.ts                  # bytes / dates / scores
```

Server vs. client split (per Next.js 16 docs): `page.tsx`/`layout.tsx`
are Server Components; everything interactive is a Client Component
(`"use client"` at the workspace/hooks/components that need state,
effects, `localStorage`, or browser APIs).

Deployment: build with `API` reachable from the browser — set
`NEXT_PUBLIC_API_URL` at build time (it is inlined into the client bundle),
e.g. in Docker Compose or your host's environment settings.
