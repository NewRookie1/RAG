/**
 * Typed client for the Seekwell FastAPI service.
 *
 * Base URL comes from NEXT_PUBLIC_API_URL (see .env.example); it defaults
 * to the local FastAPI dev server. All errors are normalized to ApiError
 * carrying the API's `detail` message so the UI can show it verbatim.
 */

import type {
  AskRequest,
  AskResponse,
  DocumentOut,
  HealthOut,
  UploadResponse,
} from "./types";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseError(response: Response): Promise<ApiError> {
  let detail = `Request failed (${response.status} ${response.statusText})`;
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "detail" in body) {
      const value = (body as { detail: unknown }).detail;
      if (typeof value === "string" && value.trim()) detail = value;
      else if (Array.isArray(value)) {
        // FastAPI validation errors: [{loc, msg, ...}, ...]
        detail = value
          .map((item) =>
            item && typeof item === "object" && "msg" in item
              ? String((item as { msg: unknown }).msg)
              : String(item),
          )
          .join("; ");
      }
    }
  } catch {
    // Non-JSON error body — keep the generic message above.
  }
  return new ApiError(detail, response.status);
}

async function requestJson<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<T> {
  const { timeoutMs = 120_000, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      signal: controller.signal,
      headers: {
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...rest.headers,
      },
    });
    if (!response.ok) throw await parseError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(
        "The request timed out. Is the API running on " + API_BASE_URL + "?",
        408,
      );
    }
    throw new ApiError(
      `Could not reach the API at ${API_BASE_URL}. Start it with: uvicorn app.main:app --port 8000`,
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  baseUrl: API_BASE_URL,

  getHealth(signal?: AbortSignal): Promise<HealthOut> {
    return requestJson<HealthOut>("/api/v1/health", { signal, timeoutMs: 10_000 });
  },

  listDocuments(): Promise<DocumentOut[]> {
    return requestJson<DocumentOut[]>("/api/v1/documents");
  },

  deleteDocument(documentId: string): Promise<void> {
    return requestJson<void>(`/api/v1/documents/${encodeURIComponent(documentId)}`, {
      method: "DELETE",
    });
  },

  askQuestion(payload: AskRequest): Promise<AskResponse> {
    return requestJson<AskResponse>("/api/v1/chat/ask", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /**
   * Upload via XMLHttpRequest so the UI gets real progress (fetch cannot
   * report upload progress). Resolves with the indexed document.
   */
  uploadDocument(
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<UploadResponse> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE_URL}/api/v1/documents`);
      xhr.timeout = 300_000;

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress?.(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as UploadResponse);
          } catch {
            reject(new ApiError("The API returned an unreadable response.", xhr.status));
          }
        } else {
          let detail = `Upload failed (${xhr.status})`;
          try {
            const body: unknown = JSON.parse(xhr.responseText);
            if (body && typeof body === "object" && "detail" in body) {
              const value = (body as { detail: unknown }).detail;
              if (typeof value === "string" && value.trim()) detail = value;
            }
          } catch {
            // keep generic detail
          }
          reject(new ApiError(detail, xhr.status));
        }
      };

      xhr.onerror = () =>
        reject(
          new ApiError(
            `Could not reach the API at ${API_BASE_URL}. Start it with: uvicorn app.main:app --port 8000`,
            0,
          ),
        );
      xhr.ontimeout = () => reject(new ApiError("Upload timed out.", 408));

      const form = new FormData();
      form.append("file", file);
      xhr.send(form);
    });
  },
};
