"use client";

import { useState } from "react";
import { AlertTriangle, Library, Menu, RefreshCw, X } from "lucide-react";

import { useWorkspace } from "@/hooks/use-workspace";
import { ChatPanel } from "@/components/chat/chat-panel";
import { DocumentList } from "@/components/documents/document-list";
import { UploadZone } from "@/components/documents/upload-zone";
import { AppHeader } from "@/components/layout/app-header";
import { ParticleBackground } from "@/components/layout/particle-background";

function Banners({ workspace }: { workspace: ReturnType<typeof useWorkspace> }) {
  const { healthState, bannerError, setBannerError, refreshHealth } = workspace;
  const degraded =
    healthState.status === "online" && !healthState.health.gemini_configured;

  return (
    <div className="space-y-2">
      {healthState.status === "offline" ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            The API is not reachable. Start it with{" "}
            <code className="rounded bg-red-100 px-1 py-0.5 font-mono text-xs dark:bg-red-950">
              uvicorn app.main:app --port 8000
            </code>{" "}
            in <code className="font-mono text-xs">services/api</code>.
          </span>
          <button
            type="button"
            onClick={() => void refreshHealth()}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-red-500"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Retry
          </button>
        </div>
      ) : null}

      {degraded ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            The API is running <strong>without a Gemini key</strong>, so uploads
            and questions return <strong>503</strong>. Set{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs dark:bg-amber-950">
              GEMINI_API_KEY
            </code>{" "}
            in <code className="font-mono text-xs">services/api/.env</code> and
            restart the API.
          </span>
        </div>
      ) : null}

      {bannerError ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
        >
          <span className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {bannerError}
          </span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="shrink-0 rounded-md p-1 transition hover:bg-red-100 dark:hover:bg-red-950"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Workspace() {
  const workspace = useWorkspace();
  const { documents, healthState } = workspace;
  const [libraryOpen, setLibraryOpen] = useState(true);
  const totalChunks =
    healthState.status === "online"
      ? healthState.health.chunks
      : documents.reduce((sum, doc) => sum + doc.chunks, 0);

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      {/* Animated neon ambience */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="seekwell-orb absolute -top-32 left-[8%] h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl dark:bg-indigo-500/25" />
        <div
          className="seekwell-orb absolute top-[35%] -right-32 h-[28rem] w-[28rem] rounded-full bg-cyan-400/10 blur-3xl dark:bg-cyan-500/20"
          style={{ animationDelay: "-6s" }}
        />
        <div
          className="seekwell-orb absolute -bottom-40 left-[35%] h-80 w-80 rounded-full bg-fuchsia-500/10 blur-3xl dark:bg-fuchsia-500/15"
          style={{ animationDelay: "-12s" }}
        />
      </div>
      <ParticleBackground />
      <AppHeader workspace={workspace} />

      <main className="relative z-10 flex w-full flex-1 flex-col gap-3 px-2 py-3 sm:px-3">
        <Banners workspace={workspace} />

        <div className="grid flex-1 gap-3 lg:min-h-0 lg:grid-cols-[340px_minmax(0,1fr)]">
          {/* Library */}
          <aside className="flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
            <section className="rounded-2xl border border-zinc-200/80 bg-white/75 p-3 shadow-[0_12px_44px_-16px_rgba(99,102,241,0.28)] backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/60">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-impact flex items-center gap-2 text-base tracking-wide">
                  <Library className="h-4 w-4 text-indigo-600" aria-hidden />
                  Document library
                </h2>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLibraryOpen((open) => !open)}
                    aria-expanded={libraryOpen}
                    aria-controls="document-library-body"
                    aria-label={
                      libraryOpen
                        ? "Collapse upload section"
                        : "Expand upload section"
                    }
                    title={
                      libraryOpen
                        ? "Collapse upload section"
                        : "Expand upload section"
                    }
                    className="rounded-lg border border-zinc-200/80 bg-white/70 p-1.5 text-zinc-500 backdrop-blur transition hover:border-indigo-300 hover:text-indigo-600 hover:shadow-[0_0_16px_rgba(99,102,241,0.35)] dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-400 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
                  >
                    <Menu className="h-4 w-4" aria-hidden />
                  </button>
                  <span className="text-[11px] leading-none text-zinc-400 dark:text-zinc-500">
                    {documents.length}{" "}
                    {documents.length === 1 ? "document" : "documents"} ·{" "}
                    {totalChunks} chunks
                  </span>
                </div>
              </div>
              <div
                id="document-library-body"
                aria-hidden={!libraryOpen}
                className={`grid transition-all duration-500 ease-in-out ${
                  libraryOpen
                    ? "mt-3 grid-rows-[1fr] opacity-100"
                    : "mt-0 grid-rows-[0fr] opacity-0 invisible"
                }`}
              >
                <div className="min-h-0 overflow-hidden">
                  <UploadZone workspace={workspace} />
                  <div className="mt-4">
                    <DocumentList workspace={workspace} />
                  </div>
                </div>
              </div>
            </section>

            <section className="hidden rounded-2xl border border-zinc-200/80 bg-white/60 p-3 text-xs leading-relaxed text-zinc-500 backdrop-blur-xl lg:block dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-400">
              <p className="font-impact text-sm tracking-wide text-zinc-700 dark:text-zinc-200">
                How retrieval works
              </p>
              <p className="mt-1">
                PDFs are split into overlapping chunks, embedded into vectors
                and searched with FAISS. The most relevant chunks are given to
                Gemini as the only allowed context — if your answer
                isn&apos;t in them, Seekwell says so instead of guessing.
              </p>
            </section>
          </aside>

          {/* Chat */}
          <div className="flex min-h-[540px] flex-col lg:min-h-0">
            <ChatPanel workspace={workspace} />
          </div>
        </div>

        <footer className="py-1 text-center text-[11px] text-zinc-400 dark:text-zinc-600">
          Seekwell · Next.js + FastAPI RAG · Answers are grounded in your
          uploaded PDFs only.
        </footer>
      </main>
    </div>
  );
}
