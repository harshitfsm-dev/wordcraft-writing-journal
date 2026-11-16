import { describe, expect, it } from "vitest";
import { parsePracticeOutput, practiceInputSchema } from "@/lib/vocabularyPractice";

describe("personalized vocabulary practice", () => {
  const input = { word: "elated", meaning: "Very happy", partOfSpeech: "Adjective", context: "Finishing my first marathon" };
  it("requires a word and writing context", () => {
    expect(practiceInputSchema.safeParse({ ...input, word: " " }).success).toBe(false);
    expect(practiceInputSchema.safeParse({ ...input, context: " " }).success).toBe(false);
    expect(practiceInputSchema.parse(input).context).toBe("Finishing my first marathon");
  });
  it("returns personalized sentences containing the saved word", () => {
    const sentences = ["I felt elated crossing the marathon finish line.", "Elated, I called my family after the race.", "The crowd left me elated after my first marathon."];
    expect(parsePracticeOutput(JSON.stringify({ sentences }), "elated")).toEqual(sentences);
    expect(() => parsePracticeOutput(JSON.stringify({ sentences: ["I was happy.", ...sentences.slice(1)] }), "elated")).toThrow();
  });
  it("rejects malformed AI output", () => {
    expect(() => parsePracticeOutput("not JSON", "elated")).toThrow();
    expect(() => parsePracticeOutput('{"sentences":[]}', "elated")).toThrow();
  });
});