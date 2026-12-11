import { Workspace } from "@/components/workspace";

/**
 * Server Component shell — all interactivity lives in the client-side
 * Workspace (chat state, uploads, API polling). See
 * node_modules/next/dist/docs/app/getting-started/server-and-client-components.md
 */
export default function HomePage() {
  return <Workspace />;
}
