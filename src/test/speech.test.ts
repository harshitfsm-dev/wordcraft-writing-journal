import { describe, expect, it } from "vitest";
import { addLevel, emptyBars, markTranscript } from "@/utils/speech";

const marked = (text: string, ...originals: string[]) =>
  markTranscript(text, originals.map((original) => ({ original })))
    .flatMap((p) => (p.kind === "mistake" ? [[p.index, p.parts.map((x) => (x.kind === "text" ? x.text : "|")).join("")]] : []));

describe("voice timeline", () => {
  it("keeps the loudest level heard in each slice of time", () => {
    let bars = addLevel(emptyBars(4), 0.1, 0.8);
    bars = addLevel(bars, 0.2, 0.3, 0.1);
    expect(bars).toEqual([0.8, 0, 0, 0]);
  });
  it("fills slices a slow background tab skipped, without touching earlier ones", () => {
    expect(addLevel([0.8, 0, 0, 0], 0.8, 0.5, 0.1)).toEqual([0.8, 0.5, 0.5, 0.5]);
  });
  it("stays inside the timeline when the time runs over", () => {
    expect(addLevel(emptyBars(2), 1.2, 0.5, 0.9)).toEqual([0, 0.5]);
  });
});

describe("marking mistakes in a transcript", () => {
  it("splits text, pauses and mistakes, and loses nothing", () => {
    expect(markTranscript("So people was here. [pause 2.4s] Yes.", [{ original: "people was" }])).toEqual([
      { kind: "text", text: "So " },
      { kind: "mistake", index: 0, parts: [{ kind: "text", text: "people was" }] },
      { kind: "text", text: " here. " }, { kind: "pause", seconds: "2.4" }, { kind: "text", text: " Yes." },
    ]);
  });
  it("ignores case, punctuation and a pause inside the phrase", () => {
    expect(marked("Before, [pause 2.0s] People was watching", "before people was")).toEqual([[0, "Before, | People was"]]);
  });
  it("matches whole words only", () => {
    expect(marked("The wants he want", "want")).toEqual([[0, "want"]]);
  });
  it("matches a repeated phrase in the order it was said", () => {
    const parts = markTranscript("he go and he go", [{ original: "he go" }, { original: "he go" }]);
    expect(parts.map((p) => (p.kind === "mistake" ? p.index : "-"))).toEqual([0, "-", 1]);
  });
  it("leaves out a mistake it can't find", () => {
    expect(marked("All fine (really).", "not there", "?", "fine (really)")).toEqual([[2, "fine (really"]]);
  });
});
