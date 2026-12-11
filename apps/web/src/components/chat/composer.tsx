"use client";

import { useRef, useState } from "react";
import { ArrowUp, Loader2 } from "lucide-react";

const MAX_LENGTH = 4000;

export function Composer({
  disabled,
  isSending,
  hasDocuments,
  onSend,
}: {
  disabled: boolean;
  isSending: boolean;
  hasDocuments: boolean;
  onSend: (question: string) => void;
}) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const question = value.trim();
    if (!question || disabled || isSending) return;
    onSend(question);
    setValue("");
    textareaRef.current?.focus();
  }

  return (
    <div className="border-t border-zinc-200/70 bg-white/70 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/70">
      <div className="px-3 py-3 sm:px-4">
        <div className="flex items-end gap-2 rounded-2xl border border-zinc-300 bg-white/90 p-2 shadow-sm backdrop-blur transition focus-within:border-indigo-400 focus-within:shadow-[0_0_30px_rgba(99,102,241,0.3)] focus-within:ring-2 focus-within:ring-indigo-100 dark:border-white/10 dark:bg-zinc-900/90 dark:focus-within:ring-indigo-950">
          <label htmlFor="chat-question" className="sr-only">
            Ask a question about your documents
          </label>
          <textarea
            id="chat-question"
            ref={textareaRef}
            value={value}
            disabled={disabled || isSending}
            rows={2}
            maxLength={MAX_LENGTH}
            placeholder={
              hasDocuments
                ? "Ask anything about your documents…"
                : "Upload a PDF first, then ask a question…"
            }
            className="max-h-40 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 disabled:opacity-60 dark:text-zinc-50"
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <button
            type="button"
            onClick={submit}
            disabled={disabled || isSending || value.trim().length === 0}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.55)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-none disabled:bg-zinc-300 disabled:text-zinc-500 disabled:shadow-none dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400"
            aria-label="Send question"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <ArrowUp className="h-4 w-4" aria-hidden />
            )}
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] text-zinc-400 dark:text-zinc-500">
          Enter to send · Shift+Enter for a new line · Answers cite the exact
          PDF page, and say so when your documents don&apos;t contain the answer.
        </p>
      </div>
    </div>
  );
}
