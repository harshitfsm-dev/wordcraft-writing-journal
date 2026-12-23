import type { Answer } from "@/types";

/** A piece of an answer: text, or a numbered link to one of its sources. */
export type AnswerPart =
  | { kind: "text"; text: string; bold: boolean }
  | { kind: "citation"; number: number; postId: string };

/** "[post 12]" or "[post 12, post 14]", with the space before it. */
const CITATION = /\s*\[(posts?\s*\d+(?:\s*,\s*(?:posts?\s*)?\d+)*)\]/gi;
const idsIn = (citation: string) => citation.match(/\d+/g) ?? [];

/** Puts sources in the order the text first cites them, so their numbers read 1, 2, 3. */
export function inCitedOrder<T extends { postId: string }>(text: string, sources: T[]): T[] {
  const order = [...text.matchAll(CITATION)].flatMap((m) => idsIn(m[1]!));
  const rank = (s: T) => { const i = order.indexOf(s.postId); return i < 0 ? order.length : i; };
  return [...sources].sort((a, b) => rank(a) - rank(b));
}

/**
 * Splits an answer for display. Citations such as "[post 12]" or "[post 12, post 14]" become
 * numbers that match the source list, and "**bold**" becomes bold. A cited post that is not among
 * the sources is left out, because there is nothing to link to.
 */
export function parseAnswer({ text, sources }: Answer): AnswerPart[] {
  const parts: AnswerPart[] = [];
  const add = (raw: string) => {
    raw.replace(/^(\s*)[*-] /gm, "$1• ").split(/\*\*(.+?)\*\*/g).forEach((piece, i) => {
      if (piece) parts.push({ kind: "text", text: piece, bold: i % 2 === 1 });
    });
  };
  let end = 0;
  // The space before a citation goes with it, so the number sits next to the word.
  for (const match of text.matchAll(CITATION)) {
    add(text.slice(end, match.index));
    end = match.index + match[0].length;
    for (const id of idsIn(match[1]!)) {
      const i = sources.findIndex((s) => s.postId === id);
      if (i >= 0) parts.push({ kind: "citation", number: i + 1, postId: id });
    }
  }
  add(text.slice(end));
  return parts;
}
