"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Loader2, Plus } from "lucide-react";

import type { Workspace } from "@/hooks/use-workspace";

export function UploadZone({ workspace }: { workspace: Workspace }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const { uploadState, uploadFiles } = workspace;

  function handleFiles(files: FileList | null) {
    if (files && files.length > 0) uploadFiles(files);
  }

  return (
    <div>
      <button
        type="button"
        aria-label="Upload PDF documents"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        className={`upload-neon flex w-full flex-col gap-3 rounded-2xl border px-4 py-3.5 text-left transition duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          isDragging
            ? "border-indigo-400 bg-indigo-50 shadow-[0_0_32px_rgba(99,102,241,0.35)] dark:bg-indigo-950/40"
            : "border-zinc-200 bg-white/60 hover:border-indigo-300 hover:shadow-[0_0_26px_rgba(99,102,241,0.22)] dark:border-white/10 dark:bg-zinc-900/50 dark:hover:border-indigo-500/60"
        }`}
      >
        <span className="flex w-full items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 ring-1 ring-indigo-500/25 dark:bg-indigo-400/15">
            {uploadState ? (
              <Loader2
                className="h-5 w-5 animate-spin text-indigo-500"
                aria-hidden
              />
            ) : (
              <Image
                src="/pdf-icon.svg"
                alt=""
                width={20}
                height={20}
                unoptimized // SVG: skip the image optimizer (it blocks SVG by default)
                className="h-5 w-5 dark:invert"
              />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-impact block text-base tracking-wide text-zinc-800 dark:text-zinc-100">
              {uploadState ? "Indexing…" : "Upload PDFs"}
            </span>
            <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              Drag &amp; drop or click · max 25 MB
            </span>
          </span>
          <Plus
            className="h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500"
            aria-hidden
          />
        </span>
        {uploadState ? (
          <span className="w-full">
            <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              {uploadState.filename} —{" "}
              {uploadState.progress < 100
                ? `${uploadState.progress}%`
                : "Processing PDF…"}
            </span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <span
                className="block h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 transition-[width]"
                style={{ width: `${uploadState.progress}%` }}
              />
            </span>
          </span>
        ) : null}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = ""; // allow re-uploading the same file
        }}
      />
    </div>
  );
}
