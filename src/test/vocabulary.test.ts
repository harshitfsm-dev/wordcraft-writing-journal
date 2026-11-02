import { beforeEach, describe, expect, it, vi } from "vitest";
import { vocabularyService } from "@/services/vocabularyService";
import { authService } from "@/services/authService";

const v = { word: "Elated", partOfSpeech: "Adjective", meaning: "Very happy.", originalWord: "very happy", exampleSentence: "She was elated." };

describe("saved vocabulary", () => {
  beforeEach(() => { localStorage.clear(); vi.spyOn(authService, "currentUserId").mockReturnValue("u1"); });
  it("saves a word once with several example sentences", async () => {
    await vocabularyService.save(v, "p1");
    await vocabularyService.save({ ...v, word: "elated" }, "p2");
    const list = await vocabularyService.getSaved();
    expect(list).toHaveLength(1);
    expect(list[0]!.examples[0]).toBe("She was elated.");
    expect(list[0]!.examples.length).toBe(4);
  });
  it("only shows the signed-in user's words and can remove them", async () => {
    await vocabularyService.save(v, null);
    vi.spyOn(authService, "currentUserId").mockReturnValue("u2");
    expect(await vocabularyService.getSaved()).toHaveLength(0);
    vi.spyOn(authService, "currentUserId").mockReturnValue("u1");
    await vocabularyService.remove("ELATED");
    expect(await vocabularyService.getSaved()).toHaveLength(0);
  });
});
