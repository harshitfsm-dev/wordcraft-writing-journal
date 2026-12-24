import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authService } from "@/services/authService";
import { categoryService } from "@/services/categoryService";
import { speakingService } from "@/services/speakingService";
import { postService } from "@/services/postService";
import { writingFeedbackService } from "@/services/writingFeedbackService";
import { session } from "@/utils/session";
import { ApiRequestError } from "@/services/apiClient";
import { fakeToken, page, rawPost, signIn, stubApi, type Call } from "./apiMock";
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); session.clear(); });
afterEach(() => vi.unstubAllGlobals());
describe("auth", () => {
  const tokens = (sub = "42", email = "a@b.co") => ({ accessToken: fakeToken(sub, email), tokenType: "Bearer", expiresIn: 900 });
  it("asks for a reset link without a token and accepts an empty 202", async () => {
    const { calls } = stubApi({ "POST /api/auth/forgot-password": { status: 202, body: undefined } });
    await expect(authService.requestPasswordReset("  a@b.co ")).resolves.toBeUndefined();
    expect(calls[0]?.body).toEqual({ email: "a@b.co" });
    expect(calls[0]?.headers["Authorization"]).toBeUndefined();
  });
  it("sends the reset token with the new password and surfaces an expired link", async () => {
    const { calls } = stubApi({ "POST /api/auth/reset-password": { status: 204 } });
    await authService.resetPassword("tok", "new-pass-1");
    expect(calls[0]?.body).toEqual({ token: "tok", password: "new-pass-1" });
    stubApi({ "POST /api/auth/reset-password": { status: 400, body: { message: "This reset link is invalid or has expired. Ask for a new one." } } });
    await expect(authService.resetPassword("old", "new-pass-1")).rejects.toMatchObject({ status: 400 });
  });
  it("signs in, sending cookies, and keeps the profile", async () => {
    const { fetchMock } = stubApi({ "POST /api/auth/login": tokens() });
    const user = await authService.login("A@b.co", "password1");
    expect(user).toMatchObject({ id: "42", email: "a@b.co" });
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).credentials).toBe("include");
    expect(session.token()).not.toBeNull();
    expect(session.profile()?.id).toBe("42");
  });
  it("registers, then signs in, and remembers the name", async () => {
    stubApi({
      "POST /api/auth/register": { status: 201, body: { id: 5, name: "Maya", email: "m@x.co" } },
      "POST /api/auth/login": tokens("5", "m@x.co"),
    });
    expect(await authService.register("Maya", "m@x.co", "password1")).toMatchObject({ id: "5", name: "Maya" });
  });
  it("shows the API's message for bad credentials", async () => {
    stubApi({ "POST /api/auth/login": { status: 401, body: { message: "Invalid email or password" } } });
    await expect(authService.login("a@b.co", "bad")).rejects.toThrow("Invalid email or password");
  });
  it("restores the session from the refresh cookie after a reload", async () => {
    session.save(fakeToken(), { id: "42", name: "A", email: "a@b.co" }, true);
    session.setToken(null); // a reload drops the in-memory token
    const { calls } = stubApi({ "POST /api/auth/refresh": tokens() });
    expect((await authService.restore())?.id).toBe("42");
    expect(calls.map((c) => c.path)).toEqual(["/api/auth/refresh"]);
    expect(session.token()).not.toBeNull();
  });
  it("does not call the API when nobody was signed in", async () => {
    const { fetchMock } = stubApi({});
    expect(await authService.restore()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("signs the user out when the refresh cookie is no longer valid", async () => {
    session.save(fakeToken(), { id: "42", name: "A", email: "a@b.co" }, true);
    session.setToken(null);
    stubApi({ "POST /api/auth/refresh": { status: 401, body: { message: "expired" } } });
    expect(await authService.restore()).toBeNull();
    expect(session.profile()).toBeNull();
  });
  it("logs out on the server and clears the session, even if the server is down", async () => {
    session.save(fakeToken(), { id: "42", name: "A", email: "a@b.co" }, true);
    const { calls } = stubApi({ "POST /api/auth/logout": { status: 204 } });
    await authService.logout();
    expect(calls[0]?.path).toBe("/api/auth/logout");
    expect(session.profile()).toBeNull();
    session.save(fakeToken(), { id: "42", name: "A", email: "a@b.co" }, true);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("down")));
    await authService.logout();
    expect(session.token()).toBeNull();
  });
});
describe("requests", () => {
  it("send the bearer token", async () => {
    signIn();
    const { calls } = stubApi({ "GET /api/categories": [] });
    await categoryService.getCategories();
    expect(calls[0]?.headers["Authorization"]).toMatch(/^Bearer /);
  });
  it("refresh once and retry when the access token is rejected", async () => {
    signIn();
    let n = 0;
    const { calls } = stubApi({
      "GET /api/categories": () => (n++ === 0 ? { status: 401, body: { message: "expired" } } : []),
      "POST /api/auth/refresh": { accessToken: fakeToken("1"), tokenType: "Bearer", expiresIn: 900 },
    });
    expect(await categoryService.getCategories()).toEqual([]);
    expect(calls.map((c) => c.path)).toEqual(["/api/categories", "/api/auth/refresh", "/api/categories"]);
  });
  it("share one refresh between simultaneous requests", async () => {
    signIn();
    session.setToken(null);
    const { calls } = stubApi({
      "GET /api/categories": [],
      "POST /api/auth/refresh": { accessToken: fakeToken("1"), tokenType: "Bearer", expiresIn: 900 },
    });
    await Promise.all([categoryService.getCategories(), categoryService.getCategories(), categoryService.getCategories()]);
    expect(calls.filter((c) => c.path === "/api/auth/refresh")).toHaveLength(1);
  });
  it("fail as signed out when there is no session to refresh", async () => {
    stubApi({ "POST /api/auth/refresh": { status: 401, body: {} } });
    await expect(categoryService.getCategories()).rejects.toMatchObject({ status: 401 });
    await expect(categoryService.getCategories()).rejects.toBeInstanceOf(ApiRequestError);
  });
  it("report an unreachable server", async () => {
    signIn();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fail")));
    await expect(categoryService.getCategories()).rejects.toThrow(/reach the server/);
  });
});
describe("categories", () => {
  beforeEach(signIn);
  it("maps colour to color and keeps the creation date", async () => {
    stubApi({ "GET /api/categories": [{ id: 3, name: "Notes", description: null, colour: "#fff", isActive: true, createdAt: "2026-01-01T00:00:00" }] });
    expect(await categoryService.getCategories()).toEqual([{ id: "3", name: "Notes", description: "", color: "#fff", type: "WRITING", usageCount: 0, createdAt: "2026-01-01T00:00:00" }]);
  });
  it("deletes only the category, since the API keeps its posts", async () => {
    const { calls } = stubApi({ "DELETE /api/categories/3": { status: 204 } });
    await categoryService.deleteCategory("3");
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(["DELETE /api/categories/3"]);
  });
});
describe("posts and feedback", () => {
  beforeEach(signIn);
  const analyzed = rawPost({ aiImprovedTitle: "Better", aiImprovedDescription: "<p>Better text</p>", improvedSentences: [{ original: "a", improved: "b" }] });
  it("asks the API to search, filter and sort", async () => {
    const { calls } = stubApi({ "GET /api/posts": page([rawPost({ id: 1, categories: [{ id: 3 }] })]) });
    await postService.getPostsByFilters({ search: "lake", categoryId: "3", from: "2026-11-01", to: "2026-11-30", sort: "words" });
    const q = calls[0]!.query;
    expect([q.get("q"), q.getAll("categoryId"), q.get("createdFrom"), q.get("createdTo"), q.get("sort"), q.get("order")]).toEqual(["lake", ["3"], "2026-11-01", "2026-11-30", "wordCount", "desc"]);
  });
  it("keeps only uncategorized posts for the 'none' filter", async () => {
    stubApi({ "GET /api/posts": page([rawPost({ id: 1, categories: [{ id: 3 }] }), rawPost({ id: 2 })]) });
    expect((await postService.getPostsByFilters({ categoryId: "none" })).map((p) => p.id)).toEqual(["2"]);
  });
  it("reads every page of posts", async () => {
    const pages = [{ ...page([rawPost({ id: 1 })]), totalPages: 2 }, { ...page([rawPost({ id: 2 })]), page: 1, totalPages: 2 }];
    stubApi({ "GET /api/posts": (c: Call) => pages[Number(c.query.get("page"))] });
    expect((await postService.getPosts()).map((p) => p.id)).toEqual(["1", "2"]);
  });
  it("maps a post and derives its status", async () => {
    stubApi({ "GET /api/posts/1": rawPost({ categories: [{ id: 9 }, { id: 8 }] }), "GET /api/posts/2": { ...analyzed, id: 2 } });
    expect(await postService.getPostById("1")).toMatchObject({ content: "<p>The lake was calm.</p>", categoryId: "9", status: "draft" });
    expect((await postService.getPostById("2")).status).toBe("analyzed");
  });
  it("creates a post, caches the vocabulary suggestions and reports the analysis status", async () => {
    const { calls } = stubApi({
      "POST /api/posts": { status: 201, body: { post: { ...analyzed }, analysisStatus: "COMPLETED", vocabularySuggestions: [{ actualWord: "happy", suggestedWord: "elated" }] } },
      "GET /api/posts/1": analyzed,
    });
    const res = await postService.submitPost({ title: "T", content: "<p>x</p>", categoryId: "3", isPublished: true });
    expect(res.analysisStatus).toBe("COMPLETED");
    expect(calls[0]?.body).toEqual({ title: "T", description: "<p>x</p>", categoryIds: [3], isPublished: true });
    const fb = await writingFeedbackService.getFeedbackByPostId("1");
    expect(fb?.vocabulary).toEqual([{ word: "elated", originalWord: "happy", partOfSpeech: "", meaning: "", exampleSentence: "" }]);
    expect(fb?.improvedVersion).toEqual({ title: "Better", content: "<p>Better text</p>" });
  });
  it("saves a draft without asking for analysis", async () => {
    const { calls } = stubApi({ "POST /api/posts": { status: 201, body: { post: rawPost(), analysisStatus: "NOT_REQUESTED", vocabularySuggestions: [] } } });
    const res = await postService.submitPost({ title: "T", content: "", categoryId: null }, { analyze: false });
    expect(calls[0]?.query.get("analyze")).toBe("false");
    expect(res.post.status).toBe("draft");
  });
  it("keeps the new post when its files fail to upload, so a retry cannot duplicate it", async () => {
    stubApi({
      "POST /api/posts": { status: 201, body: { post: rawPost(), analysisStatus: "COMPLETED", vocabularySuggestions: [] } },
      "POST /api/posts/1/media": { status: 415, body: { message: "Unsupported file" } },
    });
    const file = new File(["x"], "a.png", { type: "image/png" });
    const res = await postService.submitPost({ title: "T", content: "<p>x</p>", categoryId: null, attachments: [{ id: "a", name: "a.png", type: "image/png", size: 1, dataUrl: "", file }] });
    expect(res.post.id).toBe("1");
    expect(res.attachmentError).toBe("Unsupported file");
  });
  it("uploads each file in its own request", async () => {
    const { calls } = stubApi({
      "POST /api/posts": { status: 201, body: { post: rawPost(), analysisStatus: "NOT_REQUESTED", vocabularySuggestions: [] } },
      "POST /api/posts/1/media": { status: 201, body: [] },
      "GET /api/posts/1": rawPost(),
    });
    const attachments = ["a.png", "b.png"].map((name) => ({ id: name, name, type: "image/png", size: 1, dataUrl: "", file: new File(["x"], name) }));
    await postService.submitPost({ title: "T", content: "", categoryId: null, attachments }, { analyze: false });
    const uploads = calls.filter((c) => c.path === "/api/posts/1/media");
    expect(uploads.map((c) => (c.body as FormData).getAll("files").length)).toEqual([1, 1]);
  });
  it("has no feedback for a post that was never analyzed", async () => {
    stubApi({ "GET /api/posts/1": rawPost() });
    expect(await writingFeedbackService.getFeedbackByPostId("1")).toBeNull();
  });
  it("merges an edit into the full post, uploads new files and removes dropped ones", async () => {
    const file = new File(["hello"], "note.md", { type: "text/markdown" });
    const before = rawPost({ categories: [{ id: 3 }], media: [{ id: 11, fileName: "old.png", contentType: "image/png", fileSize: 1, url: "u" }] });
    const { calls } = stubApi({
      "GET /api/posts/1": before, "PUT /api/posts/1": before,
      "DELETE /api/posts/1/media/11": { status: 204 }, "POST /api/posts/1/media": { status: 201, body: [] },
    });
    await postService.updatePost("1", { title: "New title", attachments: [{ id: "x", name: "note.md", type: "text/markdown", size: 5, dataUrl: "", file }] });
    const put = calls.find((c) => c.method === "PUT");
    expect(put?.body).toEqual({ title: "New title", description: "<p>The lake was calm.</p>", categoryIds: [3], isPublished: false });
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(expect.arrayContaining(["DELETE /api/posts/1/media/11", "POST /api/posts/1/media"]));
  });
  it("marks edited analyzed entries outdated until they are analyzed again", async () => {
    stubApi({
      "GET /api/posts/1": analyzed, "PUT /api/posts/1": analyzed,
      "POST /api/posts/1/analyze": { post: analyzed, analysisStatus: "COMPLETED", vocabularySuggestions: [] },
    });
    await postService.updatePost("1", { title: "Changed" });
    expect((await postService.getPostById("1")).feedbackOutdated).toBe(true);
    await writingFeedbackService.generateFeedback("1");
    expect((await postService.getPostById("1")).feedbackOutdated).toBe(false);
  });
});
describe("category types", () => {
  beforeEach(signIn);
  it("asks for writing categories by default and speaking ones on request", async () => {
    const { calls } = stubApi({ "GET /api/categories": [{ id: 4, name: "Cricket", description: null, colour: null, isActive: true, type: "SPEAKING", usageCount: 2, createdAt: "2026-01-01T00:00:00" }] });
    await categoryService.getCategories();
    const [cricket] = await categoryService.getCategories("SPEAKING");
    expect(calls.map((c) => c.query.get("type"))).toEqual(["WRITING", "SPEAKING"]);
    expect(cricket).toMatchObject({ id: "4", type: "SPEAKING", usageCount: 2 });
  });
  it("sends the type when creating a category", async () => {
    const { calls } = stubApi({ "POST /api/categories": { status: 201, body: { id: 9, name: "AI", description: null, colour: "#000", isActive: true, type: "SPEAKING", usageCount: 0, createdAt: "2026-01-01T00:00:00" } } });
    await categoryService.createCategory({ name: " AI ", description: "", color: "#000", type: "SPEAKING" });
    expect(calls[0]!.body).toMatchObject({ name: "AI", type: "SPEAKING" });
  });
});
describe("speaking", () => {
  beforeEach(signIn);
  const rawSession = {
    id: 7, topic: "T20 cricket", hints: ["fans"], difficulty: "MEDIUM", durationSeconds: 120,
    category: { id: 4, name: "Cricket", colour: "#3E9B74" }, transcript: "x", annotatedTranscript: "x",
    metrics: { wordCount: 40, speakingSeconds: 30, wordsPerMinute: 80, pauseCount: 0, longestPauseSeconds: 0, fillerCount: 0, fillerWords: [] },
    analysisStatus: "COMPLETED", feedback: null, createdAt: "2026-01-01T00:00:00",
  };
  it("sends the category id as a number and the topics to avoid", async () => {
    const { calls } = stubApi({ "POST /api/speaking/topics": { topic: "T", hints: [] } });
    await speakingService.generateTopic({ difficulty: "HARD", categoryId: "4", avoidTopics: ["old"] });
    expect(calls[0]!.body).toEqual({ difficulty: "HARD", categoryId: 4, avoidTopics: ["old"] });
  });
  it("uploads the recording as multipart with its fields", async () => {
    const { calls } = stubApi({ "POST /api/speaking/sessions": { status: 201, body: rawSession } });
    const s = await speakingService.submitSession({
      audio: new Blob(["abc"], { type: "audio/webm;codecs=opus" }), topic: "T20 cricket", hints: ["fans", "money"],
      difficulty: "MEDIUM", durationSeconds: 120, categoryId: "4",
    });
    const form = calls[0]!.body as FormData;
    expect((form.get("audio") as File).name).toBe("recording.webm");
    expect(form.getAll("hints")).toEqual(["fans", "money"]);
    expect(form.get("durationSeconds")).toBe("120");
    expect(form.get("categoryId")).toBe("4");
    expect(s).toMatchObject({ id: "7", category: { id: "4", name: "Cricket", color: "#3E9B74" } });
  });
});
