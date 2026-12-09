import type { Category, Post, WritingFeedback } from "@/types";
import { countWords, formatDate } from "@/utils/text";

/**
 * Journal entries are stored as TipTap HTML. This module turns that HTML plus
 * entry metadata into plain Markdown, the format exports are written in.
 * Pure string/DOM work only — no storage, no network — so it is trivially testable.
 */

const BLOCK_TAGS = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "BLOCKQUOTE", "PRE", "HR"]);

/** Convert entry HTML into Markdown. Covers the tags the editor emits: headings,
 *  paragraphs, bullet/numbered lists, quotes, rules, code blocks and the
 *  bold / italic / underline / strike / code / link marks. */
export function htmlToMarkdown(html: string): string {
  if (!html || !html.trim()) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return blocks(doc.body).join("\n\n").trim();
}

function blocks(parent: Node): string[] {
  const out: string[] = [];
  let pending = "";

  const flush = () => {
    const t = tidy(pending);
    if (t) out.push(t);
    pending = "";
  };

  parent.childNodes.forEach((node) => {
    if (node.nodeType === 3) {
      pending += node.textContent ?? "";
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    switch (el.tagName) {
      case "P":
      case "DIV":
      case "SECTION":
      case "ARTICLE": {
        // A wrapper may hold blocks (nested editors) or just inline text.
        const hasBlocks = Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName));
        if (hasBlocks) {
          flush();
          out.push(...blocks(el));
        } else {
          pending += inline(el);
        }
        break;
      }
      case "H1":
      case "H2":
      case "H3":
      case "H4":
      case "H5":
      case "H6": {
        flush();
        const text = tidy(inline(el));
        if (text) out.push(`${"#".repeat(Number(el.tagName[1]))} ${text}`);
        break;
      }
      case "UL":
      case "OL": {
        flush();
        const lines = listLines(el, 0, el.tagName === "OL");
        if (lines.length) out.push(lines.join("\n"));
        break;
      }
      case "BLOCKQUOTE": {
        flush();
        const inner = blocks(el).join("\n\n");
        if (inner) out.push(inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n"));
        break;
      }
      case "PRE": {
        flush();
        const code = (el.textContent ?? "").replace(/\s+$/, "");
        if (code) out.push("```\n" + code + "\n```");
        break;
      }
      case "HR":
        flush();
        out.push("---");
        break;
      case "TABLE": {
        flush();
        const text = tidy(inline(el));
        if (text) out.push(text);
        break;
      }
      default:
        pending += inline(el);
    }
  });

  flush();
  return out;
}

function listLines(list: Element, depth: number, ordered: boolean): string[] {
  const lines: string[] = [];
  const start = Number(list.getAttribute("start") ?? 1) || 1;
  let index = 0;
  Array.from(list.children).forEach((li) => {
    if (li.tagName !== "LI") return;
    const marker = ordered ? `${start + index}. ` : "- ";
    index += 1;
    const pad = "  ".repeat(depth);
    let text = "";
    const nested: Element[] = [];
    li.childNodes.forEach((node) => {
      if (node.nodeType === 3) {
        text += node.textContent ?? "";
        return;
      }
      if (node.nodeType !== 1) return;
      const el = node as Element;
      if (el.tagName === "UL" || el.tagName === "OL") nested.push(el);
      else text += inline(el);
    });
    const item = tidy(text);
    if (item) lines.push(`${pad}${marker}${item}`);
    nested.forEach((nl) => lines.push(...listLines(nl, depth + 1, nl.tagName === "OL")));
  });
  return lines;
}

function inline(node: Node): string {
  if (node.nodeType === 3) return (node.textContent ?? "").replace(/\u00a0/g, " ");
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  const kids = () => Array.from(el.childNodes).map(inline).join("");
  const text = kids();
  switch (el.tagName) {
    case "BR":
      return "  \n";
    case "STRONG":
    case "B":
    case "MARK":
      return text.trim() ? `**${text}**` : "";
    case "EM":
    case "I":
      return text.trim() ? `*${text}*` : "";
    case "U":
    case "INS":
      return text.trim() ? `<u>${text}</u>` : "";
    case "S":
    case "STRIKE":
    case "DEL":
      return text.trim() ? `~~${text}~~` : "";
    case "CODE":
      return text.trim() ? `\`${text}\`` : "";
    case "A": {
      const href = el.getAttribute("href");
      if (!href || !text.trim()) return text;
      return `[${text}](${href})`;
    }
    default:
      return text;
  }
}

/** Collapse runs of spaces/tabs but keep the hard breaks `<br>` produced. */
function tidy(text: string): string {
  return text.replace(/[^\S\n]{2,}/g, " ").replace(/[ \t]+\n/g, "\n").trim();
}

// ---------------------------------------------------------------- entry -> .md

export interface PostMarkdownOptions {
  /** Emit the leading YAML front matter block. Defaults to true. */
  frontmatter?: boolean;
}

/** One journal entry as a standalone Markdown document. */
export function postToMarkdown(
  post: Post,
  category?: Category | null,
  feedback?: WritingFeedback | null,
  opts: PostMarkdownOptions = {},
): string {
  const { frontmatter = true } = opts;
  const body = htmlToMarkdown(post.content) || "*This entry is empty.*";
  const parts: string[] = [];
  if (frontmatter) parts.push(frontMatter(post, category));
  parts.push(`# ${post.title}`);
  if (!frontmatter) parts.push(`_${summaryLine(post, category)}_`);
  parts.push(body);
  if (feedback) parts.push(feedbackMarkdown(feedback));
  return `${parts.join("\n\n")}\n`;
}

function summaryLine(post: Post, category?: Category | null): string {
  return [
    category?.name ?? "Uncategorized",
    post.status === "analyzed" ? "Analyzed" : "Draft",
    `${countWords(post.content)} words`,
    `Written ${formatDate(post.createdAt)}`,
  ].join(" · ");
}

function frontMatter(post: Post, category?: Category | null): string {
  return [
    "---",
    `title: ${yaml(post.title)}`,
    `date: ${post.createdAt.slice(0, 10)}`,
    `updated: ${post.updatedAt.slice(0, 10)}`,
    `category: ${yaml(category?.name ?? "Uncategorized")}`,
    `status: ${post.status}`,
    `words: ${countWords(post.content)}`,
    "source: Inkwell",
    "---",
  ].join("\n");
}

/** YAML double-quoted scalars and JSON strings agree on the escapes we need. */
function yaml(value: string): string {
  return JSON.stringify(value ?? "");
}

function feedbackMarkdown(fb: WritingFeedback): string {
  const out: string[] = ["## Writing feedback"];

  const improved = htmlToMarkdown(fb.improvedVersion?.content ?? "");
  if (improved || fb.improvedVersion?.title) {
    const section = ["### Improved version"];
    if (fb.improvedVersion.title) section.push(`**Suggested title:** ${fb.improvedVersion.title}`);
    if (improved) section.push(improved);
    out.push(section.join("\n\n"));
  }

  if (fb.vocabulary?.length) {
    const items = fb.vocabulary.map((v) => {
      const line = `- **${v.word}** ${[v.partOfSpeech && `(${v.partOfSpeech})`, v.meaning].filter(Boolean).join(" — ")}${v.originalWord ? ` *replaces "${v.originalWord}"*` : ""}`;
      return v.exampleSentence ? `${line}\n  > ${v.exampleSentence}` : line;
    });
    out.push(["### New words", ...items].join("\n\n"));
  }

  if (fb.sentenceImprovements?.length) {
    const items = fb.sentenceImprovements.map((s) =>
      [`- **Before:** ${s.original}`, `  **After:** ${s.improved}`, s.explanation ? `  **Why:** ${s.explanation}` : ""]
        .filter(Boolean)
        .join("\n  "),
    );
    out.push(["### Better sentences", ...items].join("\n\n"));
  }

  return out.join("\n\n");
}

// ------------------------------------------------------------------- filenames

/** `A very good morning by the lake` -> `2026-11-01-a-very-good-morning-by-the-lake.md` */
export function markdownFilename(post: Post, taken: Set<string> = new Set()): string {
  const slug = slugify(post.title) || "entry";
  const base = `${post.createdAt.slice(0, 10)}-${slug}`;
  let name = `${base}.md`;
  let n = 2;
  while (taken.has(name)) {
    name = `${base}-${n}.md`;
    n += 1;
  }
  taken.add(name);
  return name;
}

export function slugify(value: string): string {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** A dated, human-readable stamp used in export filenames: `2026-11-01`. */
export function exportStamp(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
