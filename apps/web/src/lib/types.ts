/** Shared API contract types — mirror `services/api/app/schemas.py`. */

export interface SourceRef {
  document_id: string | null;
  source: string;
  page: number;
  score: number | null;
}

export interface AskRequest {
  question: string;
  session_id?: string;
  top_k?: number;
}

export interface AskResponse {
  answer: string;
  sources: SourceRef[];
  session_id: string;
}

export interface DocumentOut {
  id: string;
  filename: string;
  pages: number;
  chunks: number;
  size_bytes: number;
  uploaded_at: string;
}

export interface UploadResponse {
  document: DocumentOut;
  chunks_added: number;
}

export interface HealthOut {
  status: "ok" | "degraded";
  service: string;
  version: string;
  environment: string;
  gemini_configured: boolean;
  documents: number;
  chunks: number;
}

/** A chat message as kept in the UI (superset of the API's ChatMessage). */
export interface UiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: SourceRef[];
  createdAt: string;
}
