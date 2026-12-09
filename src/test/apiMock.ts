import { vi } from "vitest";
import { session } from "@/utils/session";
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
/** An unsigned JWT-shaped string. The app only reads its claims; the API checks the signature. */
export function fakeToken(sub = "1", email = "maya@example.com", expiresInSec = 3600): string {
  return `${b64({ alg: "HS256" })}.${b64({ sub, email, exp: Math.floor(Date.now() / 1000) + expiresInSec })}.sig`;
}
export function signIn() {
  session.save(fakeToken(), { id: "1", name: "Maya", email: "maya@example.com" }, true);
}
export interface Call { method: string; path: string; query: URLSearchParams; body: unknown; headers: Record<string, string> }
type Reply = unknown | { status: number; body?: unknown } | ((call: Call) => unknown);
/**
 * Replaces `fetch` with a table of routes keyed "METHOD /path". A reply is a JSON body,
 * `{ status, body }`, or a function returning either. Unlisted routes answer 404.
 */
export function stubApi(routes: Record<string, Reply>) {
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://test.local");
    const method = init?.method ?? "GET";
    const raw = init?.body;
    const call: Call = {
      method, path: url.pathname, query: url.searchParams, headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof raw === "string" ? JSON.parse(raw) : raw,
    };
    calls.push(call);
    const route = routes[`${method} ${url.pathname}`];
    if (route === undefined) return new Response(JSON.stringify({ message: "Not found" }), { status: 404 });
    const reply = typeof route === "function" ? (route as (c: Call) => unknown)(call) : route;
    const r = reply as { status?: number; body?: unknown } | null;
    const isEnvelope = r !== null && typeof r === "object" && "status" in r && typeof r.status === "number";
    const status = isEnvelope ? r.status! : 200;
    const body = isEnvelope ? r.body : reply;
    return status === 204 || body === undefined ? new Response(null, { status }) : new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}
export const page = <T>(content: T[]) => ({ content, page: 0, size: 100, totalElements: content.length, totalPages: 1 });
export const rawPost = (over: Record<string, unknown> = {}) => ({
  id: 1, userId: 1, title: "A very good morning", description: "<p>The lake was calm.</p>", wordCount: 4, minRead: 1,
  aiImprovedTitle: null, aiImprovedDescription: null, isPublished: false, categories: [], media: [], improvedSentences: [],
  createdAt: "2026-11-01T08:00:00", updatedAt: "2026-11-01T09:30:00", ...over,
});
