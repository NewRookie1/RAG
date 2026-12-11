import Link from "next/link";
import { GraduationCap } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-100 px-4 text-center dark:bg-zinc-950">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white">
        <GraduationCap className="h-7 w-7" aria-hidden />
      </div>
      <h1 className="mt-4 text-xl font-semibold text-zinc-900 dark:text-zinc-50">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        This route doesn&apos;t exist in Seekwell.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500"
      >
        Back to the workspace
      </Link>
    </main>
  );
}
