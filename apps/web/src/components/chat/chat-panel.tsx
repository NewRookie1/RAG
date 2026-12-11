"use client";

import Image from "next/image";
import { MessagesSquare, Plus, Sparkles } from "lucide-react";

import type { Workspace } from "@/hooks/use-workspace";
import { Composer } from "./composer";
import { HighlightLegend, MessageList } from "./message-list";

const SUGGESTIONS = [
  "Summarize the key ideas in my documents",
  "What are the most important concepts to revise?",
  "Explain the hardest idea in simple words",
  "List topics I should focus on for exams",
];

function EmptyState({ workspace }: { workspace: Workspace }) {
  const hasDocuments = workspace.documents.length > 0;

  return (
    <div className="flex h-full flex-col items-center justify-center px-4 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/15 via-violet-500/10 to-cyan-400/15 text-indigo-600 shadow-[0_0_32px_rgba(99,102,241,0.35)] ring-1 ring-indigo-500/25 dark:text-indigo-300">
        {hasDocuments ? (
          <Sparkles className="h-7 w-7" aria-hidden />
        ) : (
          <Image
            src="/pdf-icon.svg"
            alt=""
            width={28}
            height={28}
            unoptimized // SVG: skip the image optimizer (it blocks SVG by default)
            className="h-7 w-7 dark:invert"
          />
        )}
      </div>
      <h2 className="font-impact mt-4 text-xl tracking-wide text-zinc-900 dark:text-zinc-50">
        {hasDocuments ? "Ask your documents anything" : "Start by uploading a PDF"}
      </h2>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
        {hasDocuments
          ? "Seekwell answers only from your uploaded PDFs and cites the source page for every fact."
          : "Add a textbook, lecture notes or question bank from the library panel. Then ask questions and get page-cited answers."}
      </p>

      {hasDocuments ? (
        <>
          <div className="mt-6 flex max-w-lg flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => void workspace.sendMessage(suggestion)}
                disabled={workspace.isSending}
                className="rounded-full border border-zinc-200 bg-white/80 px-3.5 py-2 text-xs font-medium text-zinc-700 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-indigo-300 hover:text-indigo-700 hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
              >
                {suggestion}
              </button>
            ))}
          </div>
          <div className="mt-6">
            <HighlightLegend />
          </div>
        </>
      ) : null}
    </div>
  );
}

export function ChatPanel({ workspace }: { workspace: Workspace }) {
  const { messages, isSending, startNewChat } = workspace;
  const hasDocuments = workspace.documents.length > 0;

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-zinc-200/80 bg-white/60 shadow-[0_18px_60px_-24px_rgba(99,102,241,0.35)] backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/55">
      <div className="flex items-center justify-between border-b border-zinc-200/70 bg-white/50 px-3 py-3 backdrop-blur sm:px-4 dark:border-white/10 dark:bg-zinc-900/40">
        <div className="flex items-center gap-2">
          <MessagesSquare className="h-4 w-4 text-indigo-600" aria-hidden />
          <h2 className="font-impact text-base tracking-wide text-zinc-900 dark:text-zinc-50">
            Chat
          </h2>
          {messages.length > 0 ? (
            <span className="text-xs text-zinc-400">
              {messages.length} {messages.length === 1 ? "message" : "messages"}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={startNewChat}
          disabled={isSending}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-zinc-700 backdrop-blur transition hover:border-indigo-300 hover:shadow-[0_0_18px_rgba(99,102,241,0.28)] disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200 dark:hover:border-indigo-700"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          New chat
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <EmptyState workspace={workspace} />
        ) : (
          <div className="px-3 py-4 sm:px-4">
            <MessageList messages={messages} isSending={isSending} />
          </div>
        )}
      </div>

      {messages.length > 0 ? (
        <div className="px-3 pt-2.5 sm:px-4">
          <HighlightLegend />
        </div>
      ) : null}

      <Composer
        disabled={workspace.healthState.status === "offline" || !hasDocuments}
        isSending={isSending}
        hasDocuments={hasDocuments}
        onSend={(question) => void workspace.sendMessage(question)}
      />
    </section>
  );
}
