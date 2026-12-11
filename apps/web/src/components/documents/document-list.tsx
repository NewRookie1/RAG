"use client";

import Image from "next/image";
import { Loader2, Trash2 } from "lucide-react";

import type { Workspace } from "@/hooks/use-workspace";
import type { DocumentOut } from "@/lib/types";
import { formatBytes, formatDate } from "@/lib/format";

function DocumentRow({
  document,
  workspace,
}: {
  document: DocumentOut;
  workspace: Workspace;
}) {
  const isDeleting = workspace.deletingId === document.id;

  return (
    <li className="group rounded-xl border border-zinc-200/80 bg-white/80 p-3 backdrop-blur transition hover:border-indigo-300 hover:shadow-[0_10px_32px_-14px_rgba(99,102,241,0.45)] dark:border-white/10 dark:bg-zinc-900/70 dark:hover:border-indigo-500/50">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 dark:bg-red-950/50">
          <Image
            src="/pdf-icon.svg"
            alt=""
            width={18}
            height={18}
            unoptimized // SVG: skip the image optimizer (it blocks SVG by default)
            className="h-[18px] w-[18px] dark:invert"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-50"
            title={document.filename}
          >
            {document.filename}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {document.pages} {document.pages === 1 ? "page" : "pages"} ·{" "}
            {document.chunks} chunks · {formatBytes(document.size_bytes)}
          </p>
          <p className="text-xs text-zinc-400 dark:text-zinc-500">
            Added {formatDate(document.uploaded_at)}
          </p>
        </div>
        <button
          type="button"
          disabled={isDeleting}
          onClick={() => {
            if (
              window.confirm(
                `Remove “${document.filename}” from your library? Answers will no longer cite it.`,
              )
            ) {
              void workspace.deleteDocument(document);
            }
          }}
          className="shrink-0 rounded-lg p-1.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/50"
          aria-label={`Delete ${document.filename}`}
          title="Delete document"
        >
          {isDeleting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Trash2 className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>
    </li>
  );
}

export function DocumentList({ workspace }: { workspace: Workspace }) {
  const { documents, documentsLoading } = workspace;

  if (documentsLoading) {
    return (
      <div className="space-y-2" aria-label="Loading documents">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-[68px] animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900"
          />
        ))}
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <p className="px-2 py-1 text-center text-xs text-zinc-400 dark:text-zinc-500">
        No documents yet
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {documents.map((document) => (
        <DocumentRow key={document.id} document={document} workspace={workspace} />
      ))}
    </ul>
  );
}
