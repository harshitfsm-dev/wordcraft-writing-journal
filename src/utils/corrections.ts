import type { Post, WritingFeedback } from "@/types";

/**
 * Turns the API's improved version of an entry into corrections that can be shown inside the user's
 * own text and applied one at a time. The API keeps the entry's structure (same tags, same order), so
 * each paragraph is compared with its improved twin, word by word.
 */

/** Replace the characters from `from` to `to` with `text`. */
export interface Edit { from: number; to: number; text: string }

export interface Correction {
  /** Stays the same while other corrections are applied. */
  id: string;
  /** Position of the paragraph in the entry; TITLE for the title. */
  block: number;
  from: number;
  to: number;
  original: string;
  improved: string;
  /** The words that change. Positions are within the paragraph. */
  edits: Edit[];
}

export const TITLE = -1;

// Reading text out of HTML

const BLOCKS = "p,h1,h2,h3,h4,h5,h6,li,blockquote";
const parse = (html: string) => new DOMParser().parseFromString(html, "text/html").body;

/** The elements that directly hold text: a list item holding a paragraph gives only the paragraph. */
function blocksOf(root: HTMLElement): HTMLElement[] {
  const found = [...root.querySelectorAll<HTMLElement>(BLOCKS)].filter((e) => !e.querySelector(BLOCKS) && !e.closest("pre"));
  return found.length ? found : [root];
}

interface Leaf { node: Text | null; from: number; to: number }
/** The text nodes of a paragraph with their positions. A line break counts as one character, "\n". */
function leavesOf(block: Node): Leaf[] {
  const out: Leaf[] = [];
  let at = 0;
  const visit = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) out.push({ node: n as Text, from: at, to: (at += (n as Text).data.length) });
    else if (n.nodeName === "BR") out.push({ node: null, from: at, to: ++at });
    else n.childNodes.forEach(visit);
  };
  visit(block);
  return out;
}
const textOf = (block: Node) => leavesOf(block).map((l) => l.node?.data ?? "\n").join("");

// Comparing

interface Token { text: string; from: number; to: number }
const tokens = (s: string): Token[] =>
  [...s.matchAll(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*|\n|[^\s\p{L}\p{N}]/gu)].map((m) => ({
    // Curly and straight quotes count as the same.
    text: m[0].replace(/[‘’]/g, "'").replace(/[“”]/g, '"'), from: m.index, to: m.index + m[0].length,
  }));

/** Above this many comparisons a paragraph is treated as one change, to keep the page responsive. */
const MAX_CELLS = 4_000_000;

/** The runs of words that differ, as [start, end) in each list. */
function differences(a: Token[], b: Token[]): { a: [number, number]; b: [number, number] }[] {
  let head = 0;
  while (head < a.length && head < b.length && a[head]!.text === b[head]!.text) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail]!.text === b[b.length - 1 - tail]!.text) tail++;
  const n = a.length - head - tail, m = b.length - head - tail;
  if (!n && !m) return [];
  if (n * m > MAX_CELLS) return [{ a: [head, head + n], b: [head, head + m] }];

  // Longest common subsequence.
  const w = m + 1, len = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      len[i * w + j] = a[head + i]!.text === b[head + j]!.text ? len[(i + 1) * w + j + 1]! + 1 : Math.max(len[(i + 1) * w + j]!, len[i * w + j + 1]!);

  const out: { a: [number, number]; b: [number, number] }[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[head + i]!.text === b[head + j]!.text) { i++; j++; continue; }
    const si = i, sj = j;
    while ((i < n || j < m) && !(i < n && j < m && a[head + i]!.text === b[head + j]!.text)) {
      if (j >= m || (i < n && len[(i + 1) * w + j]! >= len[i * w + j + 1]!)) i++;
      else j++;
    }
    const last = out.at(-1);
    // One unchanged word between two changes reads better as a single change.
    if (last && head + si - last.a[1] === 1) { last.a[1] = head + i; last.b[1] = head + j; }
    else out.push({ a: [head + si, head + i], b: [head + sj, head + j] });
  }
  return out;
}

/** The edits that turn `original` into `improved`, leaving spacing alone where no word changes. */
export function diffWords(original: string, improved: string): Edit[] {
  const a = tokens(original), b = tokens(improved);
  return differences(a, b).map((d) => {
    // Take the spaces around the change from both sides, so punctuation keeps the right spacing...
    let from = d.a[0] ? a[d.a[0] - 1]!.to : 0, to = d.a[1] < a.length ? a[d.a[1]]!.from : original.length;
    let text = improved.slice(d.b[0] ? b[d.b[0] - 1]!.to : 0, d.b[1] < b.length ? b[d.b[1]]!.from : improved.length);
    // ...then drop the spaces both have, so only the words are marked.
    while (from < to && text && /\s/.test(text[0]!) && /\s/.test(original[from]!)) { from++; text = text.slice(1); }
    while (from < to && text && /\s/.test(text.at(-1)!) && /\s/.test(original[to - 1]!)) { to--; text = text.slice(0, -1); }
    return { from, to, text };
  }).filter((e) => original.slice(e.from, e.to) !== e.text);
}

/**
 * The edits for a whole paragraph. The API keeps bold, links and so on in place, so each stretch of
 * formatting is compared with its twin and no change reaches across, say, the edge of a link.
 */
function diffBlocks(mine: Node, better: Node): Edit[] {
  const a = leavesOf(mine), b = leavesOf(better);
  if (a.length !== b.length || a.some((l, i) => !l.node !== !b[i]!.node)) return diffWords(textOf(mine), textOf(better));
  return a.flatMap((l, i) => (l.node ? diffWords(l.node.data, b[i]!.node!.data).map((e) => ({ ...e, from: e.from + l.from, to: e.to + l.from })) : []));
}

export function applyEdits(text: string, edits: Edit[]): string {
  return [...edits].sort((x, y) => y.from - x.from).reduce((t, e) => t.slice(0, e.from) + e.text + t.slice(e.to), text);
}

/** Where each sentence starts and ends, without the spaces around it. */
function sentencesOf(text: string): [number, number][] {
  const raw: [number, string][] = typeof Intl !== "undefined" && "Segmenter" in Intl
    ? [...new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(text)].map((s) => [s.index, s.segment])
    : [...text.matchAll(/[^.!?\n]*(?:[.!?]+["'”’)\]]*|\n|$)\s*/g)].map((m) => [m.index, m[0]]);
  return raw.flatMap(([at, s]): [number, number][] => {
    const t = s.trim();
    if (!t) return [];
    const from = at + s.indexOf(t);
    return [[from, from + t.length]];
  });
}

const ENDS = /[.!?…]["'”’)\]]*\s*$/;

/** Groups the edits of one paragraph by the sentence they fall in. */
function correct(block: number, text: string, edits: Edit[]): Omit<Correction, "id">[] {
  const sentences = sentencesOf(text);
  const out: Omit<Correction, "id">[] = [];
  for (const e of edits) {
    const hit = sentences.filter(([from, to]) => (e.from === e.to ? from <= e.from && e.from <= to : from < e.to && e.from < to));
    const from = Math.min(e.from, ...hit.map((x) => x[0]));
    let to = Math.max(e.to, ...hit.map((x) => x[1]));
    const s = hit.at(-1), next = s && sentences[sentences.indexOf(s) + 1];
    // "I was tired. I slept." -> "I was tired, so I slept.": losing its full stop, a sentence takes in the next one.
    if (s && next && e.to >= s[1] && e.to > e.from && ENDS.test(text.slice(...s)) && !ENDS.test(e.text) && !text.slice(s[1], next[0]).includes("\n")) to = next[1];
    const last = out.at(-1);
    // A change that joins or splits sentences puts them in one correction.
    if (last && from < last.to) { last.to = Math.max(last.to, to); last.edits.push(e); }
    else out.push({ block, from, to, original: "", improved: "", edits: [e] });
  }
  return out.map((c) => ({
    ...c, original: text.slice(c.from, c.to),
    improved: applyEdits(text.slice(c.from, c.to), c.edits.map((e) => ({ ...e, from: e.from - c.from, to: e.to - c.from }))).trim(),
  }));
}

/**
 * Every correction for the entry, in reading order. When the entry was edited after the analysis, or
 * the improved version has a different structure, comparing the two would call the user's own edits
 * mistakes. Then only the suggested sentences that are still in the text are used.
 */
export function findCorrections(post: Pick<Post, "title" | "content" | "feedbackOutdated">, fb: Pick<WritingFeedback, "improvedVersion" | "sentenceImprovements">): Correction[] {
  const mine = blocksOf(parse(post.content)), better = blocksOf(parse(fb.improvedVersion.content));
  const texts = mine.map(textOf);
  const comparable = !post.feedbackOutdated && mine.length === better.length && mine.every((e, i) => e.tagName === better[i]!.tagName);

  const found: Omit<Correction, "id">[] = [];
  if (!post.feedbackOutdated) found.push(...correct(TITLE, post.title, diffWords(post.title, fb.improvedVersion.title)));
  texts.forEach((text, i) => {
    const own = comparable ? correct(i, text, diffBlocks(mine[i]!, better[i]!)) : [];
    for (const s of fb.sentenceImprovements) {
      const at = text.match(new RegExp(s.original.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+")));
      if (!at?.[0] || at.index === undefined) continue;
      const from = at.index, to = from + at[0].length;
      if (own.some((c) => c.from < to && from < c.to)) continue;
      const edits = diffWords(at[0], s.improved).map((e) => ({ ...e, from: e.from + from, to: e.to + from }));
      if (edits.length) own.push({ block: i, from, to, original: at[0], improved: s.improved, edits });
    }
    found.push(...own.sort((x, y) => x.from - y.from));
  });

  const seen = new Map<string, number>();
  return found.map((c) => {
    const key = `${c.block}:${c.original}`, n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    return { ...c, id: `${key}:${n}` };
  });
}

// Changing the entry's HTML. Edits touch only the text they change, so bold, links and lists survive.

function split(leaf: Leaf, from: number, to: number): Text {
  let node = leaf.node!;
  if (to < leaf.to) node.splitText(to - leaf.from);
  if (from > leaf.from) node = node.splitText(from - leaf.from);
  return node;
}

function span(cls: string, text = ""): HTMLElement {
  const s = document.createElement("span");
  s.className = cls;
  s.textContent = text;
  return s;
}

/** New words, underlined without the spaces around them. */
function added(text: string): Node {
  const words = text.trim(), out = document.createDocumentFragment();
  if (!words) out.append(text);
  else out.append(text.slice(0, text.indexOf(words)), span("fix-new", words), text.slice(text.indexOf(words) + words.length));
  return out;
}

function nodesBetween(block: Node, from: number, to: number): Text[] {
  return leavesOf(block).filter((l) => l.node && l.from < to && from < l.to).map((l) => split(l, Math.max(from, l.from), Math.min(to, l.to)));
}

function insertAt(block: Node, at: number, node: Node) {
  const leaf = leavesOf(block).find((l) => l.node && l.from <= at && at <= l.to);
  if (!leaf?.node) { block.appendChild(node); return; }
  const rest = leaf.node.splitText(at - leaf.from);
  rest.parentNode!.insertBefore(node, rest);
}

function replace(block: Node, e: Edit, node: Node) {
  const old = nodesBetween(block, e.from, e.to);
  if (old[0]) {
    old[0].parentNode!.insertBefore(node, old[0]);
    for (const o of old) {
      let parent = o.parentNode!;
      o.remove();
      // Don't leave an empty link or bold tag behind.
      while (parent !== block && !parent.hasChildNodes()) { const up = parent.parentNode!; up.removeChild(parent); parent = up; }
    }
  } else insertAt(block, e.from, node);
}

/** Wraps a stretch of text: in one element where the markup allows it, otherwise piece by piece. */
function wrap(block: Node, from: number, to: number, make: () => HTMLElement) {
  const nodes = nodesBetween(block, from, to);
  const first = nodes[0], last = nodes.at(-1);
  if (!first || !last) return;
  const range = document.createRange();
  range.setStartBefore(first);
  range.setEndAfter(last);
  const common = range.commonAncestorContainer;
  const under = (n: Node, edge: "previousSibling" | "nextSibling"): Node | null => {
    while (n.parentNode !== common) {
      if (n[edge] && n[edge]!.textContent) return null;
      n = n.parentNode!;
    }
    return n;
  };
  const a = under(first, "previousSibling"), z = under(last, "nextSibling");
  if (a && z) {
    const box = make();
    common.insertBefore(box, a);
    for (let n: Node | null = a; n;) { const next: Node | null = n === z ? null : n.nextSibling; box.appendChild(n); n = next; }
    return;
  }
  for (const n of nodes) {
    const box = make();
    n.parentNode!.insertBefore(box, n);
    box.appendChild(n);
  }
}

const backwards = <T extends { from: number }>(list: T[]) => [...list].sort((a, b) => b.from - a.from);
const forBlock = (list: Correction[], block: number) => backwards(list.filter((c) => c.block === block));

/** The entry with the chosen corrections made, ready to save. */
export function applyCorrections(post: Pick<Post, "title" | "content">, chosen: Correction[]): { title: string; content: string } {
  const root = parse(post.content);
  blocksOf(root).forEach((block, i) => {
    for (const c of forBlock(chosen, i)) for (const e of backwards(c.edits)) replace(block, e, document.createTextNode(e.text));
  });
  const title = applyEdits(post.title, chosen.filter((c) => c.block === TITLE).flatMap((c) => c.edits)).trim();
  return { title, content: chosen.some((c) => c.block !== TITLE) ? root.innerHTML : post.content };
}

/**
 * The entry's title and text as HTML with every correction marked. `fix` is a correction (`data-fix`
 * is its place in the list), `fix-old` the words to change, `fix-gap` a missing word, and `fix-new` words
 * already put in because the correction is in `used`. Without `pickable`, only the new words are marked.
 */
export function markCorrections(post: Pick<Post, "title" | "content">, corrections: Correction[], used: Set<string>, pickable = true): { title: string; content: string } {
  const mark = (block: HTMLElement, index: number) => {
    for (const c of forBlock(corrections, index)) {
      const done = used.has(c.id);
      let end = c.to;
      for (const e of backwards(c.edits)) {
        if (done) { replace(block, e, added(e.text)); end += e.text.length - (e.to - e.from); }
        else if (e.to > e.from) wrap(block, e.from, e.to, () => span("fix-old"));
        else insertAt(block, e.from, span("fix-gap"));
      }
      if (!pickable) continue;
      const n = corrections.indexOf(c);
      let first = true;
      wrap(block, c.from, end, () => {
        const box = span("fix");
        box.dataset["fix"] = String(n);
        // One stop for the keyboard, even when the sentence is in several pieces.
        if (first) { box.setAttribute("role", "button"); box.tabIndex = 0; first = false; }
        return box;
      });
    }
  };
  const root = parse(post.content), title = document.createElement("span");
  title.textContent = post.title;
  blocksOf(root).forEach(mark);
  mark(title, TITLE);
  return { title: title.innerHTML, content: root.innerHTML };
}
