import { BookOpenCheck, GraduationCap } from "lucide-react";

import { api } from "@/lib/api";
import type { Workspace } from "@/hooks/use-workspace";

function healthLabel(workspace: Workspace): { text: string; dotClass: string } {
  const { healthState } = workspace;
  if (healthState.status === "loading") {
    return { text: "Connecting…", dotClass: "bg-amber-500 animate-pulse" };
  }
  if (healthState.status === "offline") {
    return { text: "API offline", dotClass: "bg-red-500" };
  }
  return healthState.health.gemini_configured
    ? {
        text: "API online",
        dotClass: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]",
      }
    : {
        text: "Degraded — no API key",
        dotClass: "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]",
      };
}

export function AppHeader({ workspace }: { workspace: Workspace }) {
  const health = healthLabel(workspace);

  return (
    <header className="relative z-10 border-b border-zinc-200/70 bg-white/70 shadow-[0_10px_36px_-18px_rgba(99,102,241,0.45)] backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/70">
      <div className="flex h-16 w-full items-center justify-between gap-4 px-2 sm:px-3">
        <div className="flex items-center gap-3">
          <div className="seekwell-logo-glow flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 text-white ring-1 ring-white/40">
            <GraduationCap className="h-5 w-5" aria-hidden />
          </div>
          <div className="leading-tight">
            <p className="seekwell-title-gradient font-impact text-xl tracking-wide">
              Seekwell
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Chat with your study documents
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span
            className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            title={`FastAPI: ${api.baseUrl}`}
          >
            <span className={`h-2 w-2 rounded-full ${health.dotClass}`} aria-hidden />
            {health.text}
          </span>
          <a
            href={`${api.baseUrl}/docs`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 sm:inline-flex dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
          >
            <BookOpenCheck className="h-3.5 w-3.5" aria-hidden />
            API docs
          </a>
        </div>
      </div>
    </header>
  );
}
