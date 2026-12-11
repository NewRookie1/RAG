"use client";

import { Fragment, useEffect, useRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookOpen, Bot, User } from "lucide-react";

import type { SourceRef, UiMessage } from "@/lib/types";
import { formatScore } from "@/lib/format";

/** Tailwind styles for assistant markdown (no typography plugin needed). */
const MARKDOWN =
  "break-words text-sm leading-relaxed " +
  "[&_p]:my-3 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 " +
  "[&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 " +
  "[&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 " +
  "[&_li]:my-1 [&_li]:marker:text-indigo-500 " +
  // Highlight system (must match prompts.py): red = important, yellow =
  // feature, green = example/application. Headings are the red titles.
  "[&_strong]:rounded [&_strong]:bg-red-100 [&_strong]:px-1 " +
  "[&_strong]:font-semibold [&_strong]:text-red-900 " +
  "dark:[&_strong]:bg-red-500/20 dark:[&_strong]:text-red-100 " +
  "[&_em]:rounded [&_em]:bg-amber-100 [&_em]:px-1 [&_em]:italic " +
  "[&_em]:text-amber-900 dark:[&_em]:bg-amber-400/25 dark:[&_em]:text-amber-100 " +
  "[&_h1]:mt-3 [&_h1]:mb-1.5 [&_h1]:text-base [&_h1]:font-bold " +
  "[&_h1]:text-red-700 [&_h1]:dark:text-red-300 " +
  "[&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:text-[15px] [&_h2]:font-bold " +
  "[&_h2]:text-red-700 [&_h2]:dark:text-red-300 " +
  "[&_h3]:mt-2.5 [&_h3]:mb-1 [&_h3]:font-semibold " +
  "[&_h3]:text-red-700 [&_h3]:dark:text-red-300 " +
  "[&_a]:text-indigo-600 [&_a]:underline [&_a]:dark:text-indigo-400 " +
  "[&_code]:rounded [&_code]:bg-emerald-100 [&_code]:px-1 [&_code]:py-0.5 " +
  "[&_code]:font-sans [&_code]:text-[13px] [&_code]:font-medium " +
  "[&_code]:text-emerald-900 dark:[&_code]:bg-emerald-400/20 " +
  "[&_code]:dark:text-emerald-100 " +
  "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-zinc-100 " +
  "[&_pre]:p-3 [&_pre]:dark:bg-zinc-800 " +
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:font-mono " +
  "[&_pre_code]:text-inherit " +
  "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-zinc-300 " +
  "[&_blockquote]:pl-3 [&_blockquote]:text-zinc-500 [&_blockquote]:dark:border-zinc-600 " +
  "[&_table]:w-full [&_table]:border-collapse [&_table]:text-[13px] " +
  "[&_th]:border [&_th]:border-zinc-200 [&_th]:bg-zinc-50 [&_th]:px-2 [&_th]:py-1 " +
  "[&_th]:text-left [&_th]:dark:border-zinc-700 [&_th]:dark:bg-zinc-800 " +
  "[&_td]:border [&_td]:border-zinc-200 [&_td]:px-2 [&_td]:py-1 [&_td]:align-top [&_td]:dark:border-zinc-700 " +
  "[&_hr]:my-3 [&_hr]:border-zinc-200 [&_hr]:dark:border-zinc-700";

/**
 * Tables get a horizontal-scroll wrapper so wide tables (file paths, long
 * purposes) scroll inside the bubble instead of breaking the layout.
 */
const MARKDOWN_COMPONENTS: Components = {
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-700">
      <table className="w-full border-collapse text-[13px] leading-relaxed">
        {children}
      </table>
    </div>
  ),
};

/** Explains the red/yellow/green highlight system used in assistant answers. */
export function HighlightLegend() {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] text-zinc-500 dark:text-zinc-400"
      aria-label="Highlight legend"
    >
      <span className="font-medium">Highlights:</span>
      <span className="rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-900 dark:bg-red-500/20 dark:text-red-100">
        Important
      </span>
      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900 italic dark:bg-amber-400/25 dark:text-amber-100">
        Feature
      </span>
      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-900 dark:bg-emerald-400/20 dark:text-emerald-100">
        Example
      </span>
    </div>
  );
}

function SourceChips({ sources }: { sources?: SourceRef[] }) {
  if (!sources || sources.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Sources">
      {sources.map((source, index) => {
        const score = formatScore(source.score);
        return (
          <span
            key={`${source.source}-${source.page}-${index}`}
            className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
            title={score ?? undefined}
          >
            <BookOpen className="h-3 w-3" aria-hidden />
            {source.source} · p. {source.page}
            {score ? (
              <span className="shrink-0 whitespace-nowrap opacity-70">
                ({score})
              </span>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

function MessageBubble({ message }: { message: UiMessage }) {
  const isUser = message.role === "user";
  // Give Markdown tables a wider bubble so columns stay readable.
  const hasTable =
    !isUser && /^\s*\|.*\|\s*\n\s*\|[\s:|-]+\|/m.test(message.content);
  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          isUser
            ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
            : "bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 text-white shadow-[0_0_16px_rgba(99,102,241,0.55)]"
        }`}
        aria-hidden
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div
        className={`${
          hasTable
            ? "max-w-[97%] sm:max-w-[95%]"
            : "max-w-[92%] sm:max-w-[88%]"
        } rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
          isUser
            ? "rounded-tr-sm bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
            : "rounded-tl-sm border border-zinc-200/80 bg-white/90 text-zinc-800 shadow-[0_12px_38px_-16px_rgba(99,102,241,0.5)] backdrop-blur dark:border-white/10 dark:bg-zinc-900/85 dark:text-zinc-100"
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        ) : (
          <div className={MARKDOWN}>
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={MARKDOWN_COMPONENTS}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        )}
        {!isUser ? <SourceChips sources={message.sources} /> : null}
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex gap-3" aria-label="Assistant is thinking">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 text-white shadow-[0_0_16px_rgba(99,102,241,0.55)]">
        <Bot className="h-4 w-4" aria-hidden />
      </div>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-zinc-200 bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-900">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-2 w-2 animate-bounce rounded-full bg-zinc-400"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

export function MessageList({
  messages,
  isSending,
}: {
  messages: UiMessage[];
  isSending: boolean;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <Fragment key={message.id}>
          <MessageBubble message={message} />
        </Fragment>
      ))}
      {isSending ? <TypingIndicator /> : null}
      <div ref={bottomRef} />
    </div>
  );
}
