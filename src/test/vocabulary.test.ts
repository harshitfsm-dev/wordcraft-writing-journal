import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { vocabularyService } from "@/services/vocabularyService";
import { ApiRequestError } from "@/services/apiClient";
import { page, signIn, stubApi } from "./apiMock";
const elated = { id: 7, word: "Elated", meaning: "Very happy.", description: null, sentences: ["She was elated.", "He felt elated."], sourcePostId: 4, createdAt: "2026-11-01T10:00:00" };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); signIn(); });
afterEach(() => vi.unstubAllGlobals());
describe("saved vocabulary", () => {
  it("lists words with their API-written sentences", async () => {
    stubApi({ "GET /api/vocabulary": page([elated]) });
    const list = await vocabularyService.getSaved();
    expect(list).toEqual([{ id: "7", word: "Elated", meaning: "Very happy.", partOfSpeech: "", originalWord: "", examples: elated.sentences, note: null, sourcePostId: "4", savedAt: "2026-11-01T10:00:00" }]);
  });
  it("sends the word and its source post when saving, since the API generates the rest", async () => {
    const { calls } = stubApi({ "POST /api/vocabulary": { status: 201, body: elated } });
    await vocabularyService.save({ word: "Elated" }, "4");
    expect(calls[0]?.body).toEqual({ word: "Elated", sourcePostId: 4 });
    await vocabularyService.save({ word: "Elated" });
    expect(calls[1]?.body).toEqual({ word: "Elated" });
  });
  it("returns the existing word when it is already saved (409)", async () => {
    stubApi({ "POST /api/vocabulary": { status: 409, body: { message: "exists" } }, "GET /api/vocabulary": page([elated]) });
    expect((await vocabularyService.save({ word: "elated" })).id).toBe("7");
  });
  it("surfaces other save failures", async () => {
    stubApi({ "POST /api/vocabulary": { status: 502, body: { message: "AI unavailable" } } });
    await expect(vocabularyService.save({ word: "Elated" })).rejects.toThrow(ApiRequestError);
  });
  it("removes a word by name, ignoring case", async () => {
    const { calls } = stubApi({ "GET /api/vocabulary": page([elated]), "DELETE /api/vocabulary/7": { status: 204 } });
    await vocabularyService.remove("ELATED");
    expect(calls.map((c) => `${c.method} ${c.path}`)).toContain("DELETE /api/vocabulary/7");
  });
  it("adds a word by hand with an optional note, and explains a duplicate or unknown word", async () => {
    const { calls } = stubApi({ "POST /api/vocabulary": { status: 201, body: { ...elated, sourcePostId: null, description: "From a podcast" } } });
    const added = await vocabularyService.add("  Elated ", "  From a podcast ");
    expect(calls[0]?.body).toEqual({ word: "Elated", description: "From a podcast" });
    expect(added).toMatchObject({ note: "From a podcast", sourcePostId: null });
    const { calls: noNote } = stubApi({ "POST /api/vocabulary": { status: 201, body: elated } });
    await vocabularyService.add("Elated", "   ");
    expect(noNote[0]?.body).toEqual({ word: "Elated" });
    stubApi({ "POST /api/vocabulary": { status: 409, body: { message: "exists" } } });
    await expect(vocabularyService.add("Elated", "")).rejects.toThrow('"Elated" is already in your vocabulary.');
    stubApi({ "POST /api/vocabulary": { status: 422, body: { message: "no meaning" } } });
    await expect(vocabularyService.add("Xqzt", "")).rejects.toThrow(/couldn't find a meaning for "Xqzt"/);
  });
  it("regenerates examples and removes a word by its id", async () => {
    const { calls } = stubApi({
      "POST /api/vocabulary/7/regenerate": { ...elated, sentences: ["New one."] },
      "DELETE /api/vocabulary/7": { status: 204 },
    });
    expect((await vocabularyService.regenerate("7")).examples).toEqual(["New one."]);
    await vocabularyService.removeById("7");
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(["POST /api/vocabulary/7/regenerate", "DELETE /api/vocabulary/7"]);
  });
});
