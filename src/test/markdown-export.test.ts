import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";
import type { Category, Post, WritingFeedback } from "@/types";
import { suggestionCache } from "@/utils/suggestionCache";
import { page, rawPost, signIn, stubApi } from "./apiMock";
import { exportService } from "@/services/exportService";
import { exportStamp, htmlToMarkdown, markdownFilename, postToMarkdown, slugify } from "@/utils/markdown";

const CAT: Category = { id: "1", name: "Personal", description: "", color: "gold", type: "WRITING", usageCount: 1, createdAt: "2026-01-05T09:00:00" };

const POST: Post = {
  id: "1", title: "A very good morning", status: "analyzed", feedbackOutdated: false, isPublished: true,
  categoryId: "1", createdAt: "2026-11-01T08:00:00.000Z", updatedAt: "2026-11-01T09:30:00.000Z",
  content: "<h2>Dawn</h2><p>The lake was <strong>calm</strong> and <em>serene</em>.</p><ul><li>coffee</li><li>notes</li></ul>",
};
const POST2: Post = { ...POST, id: "2", title: "A very good morning", status: "draft", categoryId: null, content: "<p>Second entry.</p>" };

const FEEDBACK: WritingFeedback = {
  postId: "1",
  improvedVersion: { title: "A serene morning", content: "<p>The lake was <mark>serene</mark>.</p>" },
  vocabulary: [{ word: "Serene", partOfSpeech: "Adjective", meaning: "Calm and untroubled.", originalWord: "calm", exampleSentence: "The lake was serene." }],
  sentenceImprovements: [{ original: "I was very happy.", improved: "I felt accomplished.", explanation: "A stronger verb." }],
  saved: true, createdAt: "2026-11-01T10:00:00.000Z",
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  signIn();
  suggestionCache.set("1", FEEDBACK.vocabulary);
  const analyzed = rawPost({
    id: 1, aiImprovedTitle: FEEDBACK.improvedVersion.title, aiImprovedDescription: FEEDBACK.improvedVersion.content,
    improvedSentences: [{ original: "I was very happy.", improved: "I felt accomplished." }], categories: [{ id: 1 }],
    description: POST.content, createdAt: POST.createdAt, updatedAt: POST.updatedAt,
  });
  const draft = rawPost({ id: 2, description: POST2.content, createdAt: POST2.createdAt, updatedAt: POST2.updatedAt });
  stubApi({
    "GET /api/categories": [{ id: 1, name: "Personal", description: "", colour: "gold", isActive: true }],
    "GET /api/posts": page([analyzed, draft]),
    "GET /api/posts/1": analyzed,
    "GET /api/posts/2": draft,
  });
});
afterEach(() => vi.unstubAllGlobals());

function blobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(blob);
  });
}

function blobBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(blob);
  });
}

describe("htmlToMarkdown", () => {
  it("converts headings, marks and bullet lists from editor HTML", () => {
    expect(htmlToMarkdown(POST.content)).toBe("## Dawn\n\nThe lake was **calm** and *serene*.\n\n- coffee\n- notes");
  });

  it("converts numbered lists, nesting, quotes, rules, links, code and underline", () => {
    const html =
      '<ol start="3"><li>three</li><li>four<ul><li>nested</li></ul></li></ol>' +
      "<blockquote><p>Keep going.</p></blockquote><hr>" +
      '<p><a href="https://inkwell.app">site</a> and <code>x = 1</code> and <u>under</u> and <s>gone</s></p>';
    expect(htmlToMarkdown(html)).toBe(
      "3. three\n4. four\n  - nested\n\n> Keep going.\n\n---\n\n[site](https://inkwell.app) and `x = 1` and <u>under</u> and ~~gone~~",
    );
  });

  it("returns nothing for empty content", () => {
    expect(htmlToMarkdown("   ")).toBe("");
    expect(htmlToMarkdown("<p></p>")).toBe("");
  });
});

describe("postToMarkdown", () => {
  it("writes front matter, body and a feedback section", () => {
    const md = postToMarkdown(POST, CAT, FEEDBACK);
    expect(md.startsWith('---\ntitle: "A very good morning"\ndate: 2026-11-01\nupdated: 2026-11-01\ncategory: "Personal"\nstatus: analyzed\nwords: ')).toBe(true);
    expect(md).toContain("source: Inkwell\n---\n\n# A very good morning\n\n## Dawn");
    expect(md).toContain("## Writing feedback");
    expect(md).toContain("**Suggested title:** A serene morning");
    expect(md).toContain("- **Serene** (Adjective) — Calm and untroubled. *replaces \"calm\"*");
    expect(md).toContain("> The lake was serene.");
    expect(md).toContain("**Before:** I was very happy.");
    expect(md).toContain("**Why:** A stronger verb.");
  });

  it("omits front matter and feedback when asked", () => {
    const md = postToMarkdown(POST, CAT, null, { frontmatter: false });
    expect(md.startsWith("# A very good morning\n\n_Personal · Analyzed ·")).toBe(true);
    expect(md).not.toContain("Writing feedback");
    expect(md).not.toContain("category:");
  });

  it("labels an uncategorized empty entry instead of crashing", () => {
    const md = postToMarkdown({ ...POST, categoryId: null, content: "" });
    expect(md).toContain('category: "Uncategorized"');
    expect(md).toContain("*This entry is empty.*");
  });
});

describe("filenames", () => {
  it("slugifies titles and keeps duplicates unique", () => {
    const taken = new Set<string>();
    expect(markdownFilename(POST, taken)).toBe("2026-11-01-a-very-good-morning.md");
    expect(markdownFilename(POST2, taken)).toBe("2026-11-01-a-very-good-morning-2.md");
    expect(slugify("  Hello, World! — 2026 ")).toBe("hello-world-2026");
  });
});

describe("exportService", () => {
  it("builds one combined Markdown file", async () => {
    const res = await exportService.exportPosts([POST, POST2], { format: "single", includeFeedback: true });
    const text = await blobText(res.blob);
    expect(res.count).toBe(2);
    expect(res.filename).toMatch(/^inkwell-journal-\d{4}-\d{2}-\d{2}\.md$/);
    expect(text).toContain("# My Inkwell Journal");
    expect(text).toContain("_2 entries · exported");
    expect(text).toContain("_Personal · Analyzed ·");
    expect(text).toContain("_Uncategorized · Draft ·");
    expect(text).toContain("## Writing feedback");
    expect(text).not.toContain("category:");
  });

  it("zips one .md file per entry", async () => {
    const res = await exportService.exportPosts([POST, POST2], { format: "zip", includeFeedback: false });
    expect(res.filename).toMatch(/^inkwell-journal-\d{4}-\d{2}-\d{2}\.zip$/);
    const zip = await JSZip.loadAsync(await blobBytes(res.blob));
    const folder = `inkwell-journal-${exportStamp()}`;
    const files = Object.keys(zip.files).filter((n) => !n.endsWith("/")).sort();
    expect(files).toEqual([
      `${folder}/2026-11-01-a-very-good-morning-2.md`,
      `${folder}/2026-11-01-a-very-good-morning.md`,
    ]);
    const first = await zip.file(`${folder}/2026-11-01-a-very-good-morning.md`)!.async("string");
    expect(first).toContain('category: "Personal"');
    expect(first).not.toContain("Writing feedback");
  });

  it("exports a single entry with its feedback", async () => {
    const res = await exportService.exportPost(POST, { category: CAT });
    const text = await blobText(res.blob);
    expect(res.filename).toBe("2026-11-01-a-very-good-morning.md");
    expect(text).toContain('category: "Personal"');
    expect(text).toContain("## Writing feedback");
  });

  it("leaves feedback out of a single entry when asked", async () => {
    const res = await exportService.exportPost(POST, { category: CAT, includeFeedback: false });
    expect(await blobText(res.blob)).not.toContain("Writing feedback");
  });

  it("falls back to Uncategorized when the category no longer exists", async () => {
    const res = await exportService.exportPost({ ...POST2, categoryId: "99" }, { includeFeedback: false });
    expect(await blobText(res.blob)).toContain('category: "Uncategorized"');
  });
});
