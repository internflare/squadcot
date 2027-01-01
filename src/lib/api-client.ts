/**
 * SquadCot HTTP client. Every request goes through the Internflare gateway (`/api/v1/squadcot`)
 * with the Better Auth session cookie attached; the session is the only credential.
 */
/**
 * Base URL of the Internflare gateway. In development the Vite proxy forwards `/api` and
 * `/socket.io` to the gateway, so the default is same-origin; set VITE_API_URL in production.
 */
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ??
  (typeof window !== "undefined" ? window.location.origin : "")
).replace(/\/+$/, "");

export const SQUADCOT_API = `${API_BASE_URL}/api/v1/squadcot`;

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  workspaceId?: string;
  signal?: AbortSignal;
}

function extractMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (typeof record.error === "string" && record.error) return record.error;
    if (typeof record.message === "string" && record.message) return record.message;
  }
  if (status === 401) return "Your session has expired. Sign in again.";
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "That record could not be found.";
  return `Request failed (${status}).`;
}

export async function apiRequest<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.workspaceId) headers["x-squadcot-workspace"] = options.workspaceId;

  let response: Response;
  try {
    response = await fetch(`${SQUADCOT_API}${path}`, {
      method: options.method ?? "GET",
      headers,
      credentials: "include",
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error)?.name === "AbortError") throw error;
    throw new ApiError("Unable to reach SquadCot. Check your connection and try again.", 0, "NETWORK");
  }

  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(extractMessage(payload, response.status), response.status, (payload as { code?: string } | null)?.code);
  }
  return payload as T;
}
