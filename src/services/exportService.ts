import type { Category, Post, WritingFeedback } from "@/types";
import { exportStamp, markdownFilename, postToMarkdown } from "@/utils/markdown";
import { categoryService } from "./categoryService";
import { writingFeedbackService } from "./writingFeedbackService";

/**
 * Builds Markdown exports of the signed-in user's entries. Returns a Blob plus
 * the filename to save it as; the caller hands that to `deliverFile`.
 * Keeping this behind a service means the UI never touches storage or JSZip.
 */

export type ExportFormat = "zip" | "single";

export interface ExportResult {
  blob: Blob;
  filename: string;
  count: number;
}

export interface ExportOptions {
  format: ExportFormat;
  includeFeedback: boolean;
}

const MD_MIME = "text/markdown;charset=utf-8";

const mdBlob = (text: string) => new Blob([text], { type: MD_MIME });

async function feedbackFor(postIds: string[], include: boolean): Promise<Map<string, WritingFeedback>> {
  if (!include || !postIds.length) return new Map();
  const all = await writingFeedbackService.getFeedbackByPostIds(postIds);
  return new Map(all.map((f) => [f.postId, f]));
}

async function categoryMap(): Promise<Map<string, Category>> {
  const cats = await categoryService.getCategories();
  return new Map(cats.map((c) => [c.id, c]));
}

export const exportService = {
  /** Export a set of entries as one ZIP of .md files, or one combined .md file. */
  async exportPosts(posts: Post[], opts: ExportOptions): Promise<ExportResult> {
    const cats = await categoryMap();
    const fb = await feedbackFor(posts.map((p) => p.id), opts.includeFeedback);
    const stamp = exportStamp();

    if (opts.format === "single") {
      const docs = posts.map((p) => postToMarkdown(p, cats.get(p.categoryId ?? "") ?? null, fb.get(p.id), { frontmatter: false }));
      const header = `# My Inkwell Journal\n\n_${posts.length} ${posts.length === 1 ? "entry" : "entries"} · exported ${stamp}_\n\n---\n`;
      return {
        blob: mdBlob(`${header}\n${docs.join("---\n\n")}`),
        filename: `inkwell-journal-${stamp}.md`,
        count: posts.length,
      };
    }

    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    const folder = zip.folder(`inkwell-journal-${stamp}`)!;
    const taken = new Set<string>();
    posts.forEach((p) => {
      folder.file(markdownFilename(p, taken), postToMarkdown(p, cats.get(p.categoryId ?? "") ?? null, fb.get(p.id)));
    });
    const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/zip" });
    return { blob, filename: `inkwell-journal-${stamp}.zip`, count: posts.length };
  },

  /** Export one entry. `category` can be supplied by a caller that already has it. */
  async exportPost(post: Post, opts: { category?: Category | null; includeFeedback?: boolean } = {}): Promise<ExportResult> {
    const { includeFeedback = true } = opts;
    const category = opts.category !== undefined ? opts.category : (await categoryMap()).get(post.categoryId ?? "") ?? null;
    const fb = includeFeedback ? await writingFeedbackService.getFeedbackByPostId(post.id) : null;
    return {
      blob: mdBlob(postToMarkdown(post, category, fb)),
      filename: markdownFilename(post),
      count: 1,
    };
  },
};
