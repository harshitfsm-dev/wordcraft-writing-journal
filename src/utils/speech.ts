import type { SpeakingMistake } from "@/types";

/** Below this level (0 to 1) the speaker counts as silent. */
export const SILENCE = 0.05;

export const emptyBars = (count: number): number[] => Array.from({ length: count }, () => 0);

/**
 * Adds a sound level to the voice timeline at `progress` (0 to 1) and returns the new bars.
 * Each bar keeps the loudest level it has heard. Bars skipped since the last reading, which happens
 * when the browser slows a background tab down, get this level too rather than looking like silence.
 */
export function addLevel(bars: number[], progress: number, level: number, lastProgress = progress): number[] {
  const at = (p: number) => Math.min(bars.length - 1, Math.max(0, Math.floor(p * bars.length)));
  const to = at(progress), from = Math.min(to, at(lastProgress) + 1);
  return bars.map((b, i) => (i >= from && i <= to ? Math.max(b, level) : b));
}

export type TranscriptPart =
  | { kind: "text"; text: string }
  | { kind: "pause"; seconds: string }
  /** `index` is the mistake's position in the feedback. */
  | { kind: "mistake"; index: number; parts: TranscriptPart[] };

const PAUSE = /\[pause (\d+(?:\.\d+)?)s\]/;

function splitPauses(text: string): TranscriptPart[] {
  return text.split(/(\[pause \d+(?:\.\d+)?s\])/).filter(Boolean).map((t) => {
    const m = t.match(PAUSE);
    return m ? { kind: "pause", seconds: m[1]! } : { kind: "text", text: t };
  });
}

/** Matches the phrase as whole words, whatever the case, even with punctuation or a pause between its words. */
function phrasePattern(phrase: string): RegExp | null {
  const words = phrase.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  if (!words) return null;
  const gap = "[^\\p{L}\\p{N}\\[]+(?:\\[pause [\\d.]+s\\]\\s*)*";
  return new RegExp(`(^|[^\\p{L}\\p{N}])(${words.join(gap)})(?![\\p{L}\\p{N}])`, "giu");
}

/**
 * Finds each mistake in the transcript. Mistakes come in the order they were said, so a phrase that
 * appears twice is matched after the one before it. A mistake that isn't found is left out.
 */
export function markTranscript(annotated: string, mistakes: Pick<SpeakingMistake, "original">[]): TranscriptPart[] {
  const found: { from: number; to: number; index: number }[] = [];
  let cursor = 0;
  mistakes.forEach((m, index) => {
    const pattern = phrasePattern(m.original);
    if (!pattern) return;
    const free = [...annotated.matchAll(pattern)]
      .map((hit) => { const from = hit.index + hit[1]!.length; return { from, to: from + hit[2]!.length, index }; })
      .filter((x) => found.every((f) => x.to <= f.from || x.from >= f.to));
    const hit = free.find((x) => x.from >= cursor) ?? free[0];
    if (!hit) return;
    found.push(hit);
    cursor = hit.to;
  });

  const parts: TranscriptPart[] = [];
  let at = 0;
  for (const f of found.sort((a, b) => a.from - b.from)) {
    parts.push(...splitPauses(annotated.slice(at, f.from)));
    parts.push({ kind: "mistake", index: f.index, parts: splitPauses(annotated.slice(f.from, f.to)) });
    at = f.to;
  }
  parts.push(...splitPauses(annotated.slice(at)));
  return parts;
}
