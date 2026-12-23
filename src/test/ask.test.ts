import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chatService } from "@/services/chatService";
import { session } from "@/utils/session";
import { inCitedOrder, parseAnswer } from "@/utils/answer";
import type { AnswerSource } from "@/types";
import { fakeToken, signIn, stubApi } from "./apiMock";

const PATH = "POST /api/v1/chat";
const reply = (over: Record<string, unknown> = {}) => ({
  answer: "The code is 4417 [post 7].",
  sources: [{ post_id: 7, title: "Shed", file_name: null, score: 0.9, excerpt: "Shed\n\nThe code is 4417." }], ...over,
});
const source = (postId: string): AnswerSource => ({ postId, title: `Post ${postId}`, fileName: null, excerpt: "" });

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); session.clear(); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

describe("asking a question", () => {
  it("sends the question with the user's token and maps the sources", async () => {
    signIn();
    const { calls } = stubApi({ [PATH]: reply() });
    expect(await chatService.ask("What is the code?")).toEqual({
      text: "The code is 4417 [post 7].",
      sources: [{ postId: "7", title: "Shed", fileName: null, excerpt: "The code is 4417." }],
    });
    expect(calls[0]?.body).toEqual({ question: "What is the code?" });
    expect(calls[0]?.headers["Authorization"]).toMatch(/^Bearer /);
  });

  it("goes to inkwell-gen's address, but refreshes the token at the API", async () => {
    vi.stubEnv("VITE_CHAT_BASE_URL", "https://gen.example.test/");
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const fresh = await import("@/services/chatService");
    (await import("@/utils/session")).session.setToken(fakeToken());
    let n = 0;
    const { fetchMock } = stubApi({
      [PATH]: () => (n++ === 0 ? { status: 401, body: { detail: "Missing, invalid or expired token" } } : reply()),
      "POST /api/auth/refresh": { accessToken: fakeToken("1"), tokenType: "Bearer", expiresIn: 900 },
    });
    await fresh.chatService.ask("q");
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toEqual([
      "https://gen.example.test/api/v1/chat", "https://api.example.test/api/auth/refresh", "https://gen.example.test/api/v1/chat",
    ]);
  });

  it("hides the title and file name at the start of an excerpt, and marks a cut one", async () => {
    signIn();
    const excerpt = `Boiler\n\nmanual.pdf\n\n${"x".repeat(300)}`.slice(0, 300);
    stubApi({ [PATH]: reply({ sources: [{ post_id: 7, title: "Boiler", file_name: "manual.pdf", score: 1, excerpt }] }) });
    const [s] = (await chatService.ask("q")).sources;
    expect(s?.fileName).toBe("manual.pdf");
    expect(s?.excerpt).toMatch(/^x+…$/);
  });

  it("explains a server failure in plain words", async () => {
    signIn();
    stubApi({ [PATH]: { status: 503, body: { detail: "The answer could not be generated" } } });
    await expect(chatService.ask("q")).rejects.toThrow("Please try again in a moment");
  });

  it("copes with FastAPI's list of input errors", async () => {
    signIn();
    stubApi({ [PATH]: { status: 422, body: { detail: [{ msg: "too long" }] } } });
    await expect(chatService.ask("q")).rejects.toThrow("Request failed (422).");
  });
});

describe("showing an answer", () => {
  const text = (t: string, bold = false) => ({ kind: "text", text: t, bold });
  const cite = (number: number, postId: string) => ({ kind: "citation", number, postId });

  it("turns citations into numbers that match the source list", () => {
    const sources = [source("12"), source("4")];
    expect(parseAnswer({ text: "Red [post 4]. Blue [post 12, post 4].", sources })).toEqual([
      text("Red"), cite(2, "4"), text(". Blue"), cite(1, "12"), cite(2, "4"), text("."),
    ]);
  });
  it("orders sources by when they are first cited", () => {
    const sources = [source("1"), source("2"), source("3")];
    expect(inCitedOrder("A [post 3]. B [post 1, post 3].", sources).map((s) => s.postId)).toEqual(["3", "1", "2"]);
  });
  it("reads short lists of citations", () => {
    expect(parseAnswer({ text: "Both [posts 1, 2]", sources: [source("1"), source("2")] })).toEqual([text("Both"), cite(1, "1"), cite(2, "2")]);
  });
  it("drops a citation that has no source", () => {
    expect(parseAnswer({ text: "Hm [post 99].", sources: [] })).toEqual([text("Hm"), text(".")]);
  });
  it("leaves other brackets alone", () => {
    expect(parseAnswer({ text: "Use [Ctrl] and [2].", sources: [source("2")] })).toEqual([text("Use [Ctrl] and [2].")]);
  });
  it("shows bold text and bullets", () => {
    expect(parseAnswer({ text: "* **Oil**: 7 litres\n- Filter", sources: [] })).toEqual([text("• "), text("Oil", true), text(": 7 litres\n• Filter")]);
  });
});
