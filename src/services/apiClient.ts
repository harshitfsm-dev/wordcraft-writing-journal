import { API_BASE_URL, USE_MOCK } from "@/lib/config";
import { session } from "@/utils/session";
import { mockRequest, mockToken } from "./mockApi";
/** An error response from the API (its `ApiError` body) or a network failure (status 0). */
export class ApiRequestError extends Error {
  constructor(message: string, readonly status: number, readonly details: string[] = []) {
    super(message);
    this.name = "ApiRequestError";
  }
}
export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  query?: Record<string, string | number | boolean | undefined | (string | number)[]>;
  json?: unknown;
  form?: FormData;
  /** Skip the Authorization header (login and register). */
  anonymous?: boolean;
  /** Origin of another service that accepts the same access token. Defaults to the API. */
  baseUrl?: string;
}
function buildUrl(path: string, query: RequestOptions["query"], baseUrl = API_BASE_URL): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === undefined) continue;
    for (const item of Array.isArray(v) ? v : [v]) params.append(k, String(item));
  }
  const qs = params.toString();
  return `${baseUrl}${path}${qs ? `?${qs}` : ""}`;
}
const SIGNED_OUT = "You are signed out. Please sign in again.";
let refreshing: Promise<string | null> | null = null;
/**
 * Swaps the httpOnly refresh cookie for a new access token. Calls made together share one request,
 * because the API rotates the cookie on every refresh. Resolves null when there is no valid session.
 */
export function refreshAccessToken(): Promise<string | null> {
  if (USE_MOCK) return Promise.resolve(session.token() ?? mockToken());
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, { method: "POST", credentials: "include", headers: { Accept: "application/json" } });
      if (!res.ok) return null;
      const { accessToken } = (await res.json()) as { accessToken: string };
      session.setToken(accessToken);
      return accessToken;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}
export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  if (USE_MOCK) return mockRequest<T>(path, opts);
  const send = async (token: string | null): Promise<Response> => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const init: RequestInit = { method: opts.method ?? "GET", headers, credentials: "include" };
    if (opts.json !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.json);
    } else if (opts.form) {
      init.body = opts.form; // the browser sets the multipart boundary
    }
    try {
      return await fetch(buildUrl(path, opts.query, opts.baseUrl), init);
    } catch {
      throw new ApiRequestError("Could not reach the server. Check your connection and try again.", 0);
    }
  };
  let token: string | null = null;
  if (!opts.anonymous) {
    token = session.token() ?? (await refreshAccessToken());
    if (!token) {
      session.clear();
      throw new ApiRequestError(SIGNED_OUT, 401);
    }
  }
  let res = await send(token);
  // An access token the server no longer accepts: refresh once and retry.
  if (res.status === 401 && !opts.anonymous) {
    token = await refreshAccessToken();
    if (!token) {
      session.clear();
      throw new ApiRequestError(SIGNED_OUT, 401);
    }
    res = await send(token);
  }
  return parse<T>(res);
}
async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string; detail?: unknown; details?: string[] } | null;
    // The API says `message`; inkwell-gen says `detail`, which is a list for invalid input.
    const message = body?.message || (typeof body?.detail === "string" ? body.detail : "");
    throw new ApiRequestError(message || `Request failed (${res.status}).`, res.status, body?.details ?? []);
  }
  // 204, and 202 or 200 with an empty body, carry nothing to parse.
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
/** Reads every page of a paged endpoint (100 is the API's largest page size). */
export async function fetchAll<T>(path: string, query: NonNullable<RequestOptions["query"]> = {}): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; ; page++) {
    const res = await api<Page<T>>(path, { query: { ...query, page, size: 100 } });
    out.push(...res.content);
    if (page + 1 >= res.totalPages) return out;
  }
}
