import type { Post, PostAttachment, PostFilters, VocabularySuggestion } from "@/types";
import { outdatedPosts, suggestionCache } from "@/utils/suggestionCache";
import { api, fetchAll } from "./apiClient";
export type PostInput = Pick<Post, "title" | "content" | "categoryId"> & { attachments?: Post["attachments"]; isPublished?: boolean };
export type AnalysisStatus = "COMPLETED" | "SKIPPED_TOO_LONG" | "NOT_REQUESTED" | "FAILED";
export interface SentenceImprovementResponse { original: string; improved: string }
export interface MediaResponse { id: number; fileName: string; contentType: string; fileSize: number; url: string }
export interface PostResponse {
  id: number;
  title: string;
  description: string;
  aiImprovedTitle: string | null;
  aiImprovedDescription: string | null;
  isPublished: boolean;
  categories: { id: number }[];
  media: MediaResponse[];
  improvedSentences: SentenceImprovementResponse[];
  createdAt: string;
  updatedAt: string;
}
export interface PostSubmissionResponse {
  post: PostResponse;
  analysisStatus: AnalysisStatus;
  vocabularySuggestions: { actualWord: string; suggestedWord: string }[];
}
export const isAnalyzed = (r: PostResponse) => !!(r.aiImprovedTitle || r.aiImprovedDescription);
const toAttachment = (m: MediaResponse): PostAttachment => ({ id: String(m.id), name: m.fileName, type: m.contentType, size: m.fileSize, dataUrl: m.url });
/** The API stores several categories per post; the app shows the first one. */
export const toPost = (r: PostResponse): Post => ({
  id: String(r.id),
  title: r.title,
  content: r.description,
  categoryId: r.categories[0] ? String(r.categories[0].id) : null,
  attachments: r.media.map(toAttachment),
  isPublished: r.isPublished,
  status: isAnalyzed(r) ? "analyzed" : "draft",
  feedbackOutdated: isAnalyzed(r) && outdatedPosts.has(String(r.id)),
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});
export const toSuggestions = (s: PostSubmissionResponse["vocabularySuggestions"]): VocabularySuggestion[] =>
  s.map((v) => ({ word: v.suggestedWord, originalWord: v.actualWord, partOfSpeech: "", meaning: "", exampleSentence: "" }));
const SORTS = {
  newest: { sort: "createdAt", order: "desc" },
  oldest: { sort: "createdAt", order: "asc" },
  updated: { sort: "updatedAt", order: "desc" },
  words: { sort: "wordCount", order: "desc" },
} as const;
/** Turns the page's filters into the API's query parameters. "none" (no category) has no API form. */
export function postQuery(f: PostFilters) {
  const q = f.search?.trim();
  return {
    q: q || undefined,
    categoryId: f.categoryId && f.categoryId !== "all" && f.categoryId !== "none" ? [f.categoryId] : undefined,
    createdFrom: f.from || undefined,
    createdTo: f.to || undefined,
    ...SORTS[f.sort ?? "newest"],
  };
}
const body = (i: Pick<Post, "title" | "content" | "categoryId" | "isPublished">) => ({
  title: i.title,
  description: i.content,
  categoryIds: i.categoryId ? [Number(i.categoryId)] : [],
  isPublished: i.isPublished,
});
async function uploadFiles(postId: string, attachments: PostAttachment[]) {
  // One request per file: together they could pass the server's limit on the size of a request.
  for (const { file } of attachments) {
    if (!file) continue;
    const form = new FormData();
    form.append("files", file);
    await api<MediaResponse[]>(`/api/posts/${postId}/media`, { method: "POST", form });
  }
}
export const postService = {
  async getPosts(): Promise<Post[]> {
    return (await fetchAll<PostResponse>("/api/posts")).map(toPost);
  },
  /** Search, category, date range and sort are applied by the API. */
  async getPostsByFilters(f: PostFilters): Promise<Post[]> {
    const posts = (await fetchAll<PostResponse>("/api/posts", postQuery(f))).map(toPost);
    return f.categoryId === "none" ? posts.filter((p) => !p.categoryId) : posts;
  },
  async getPostById(id: string): Promise<Post> {
    return toPost(await api<PostResponse>(`/api/posts/${id}`));
  },
  /**
   * Saves a new post. The API runs the AI analysis unless `analyze` is false. The post exists once
   * this resolves, so a failed file upload is returned as `attachmentError` instead of thrown:
   * retrying the whole save would create the post a second time.
   */
  async submitPost(input: PostInput, { analyze = true }: { analyze?: boolean } = {}): Promise<{ post: Post; analysisStatus: AnalysisStatus; attachmentError?: string }> {
    const res = await api<PostSubmissionResponse>("/api/posts", { method: "POST", query: { analyze: analyze ? undefined : false }, json: body({ ...input, isPublished: input.isPublished ?? false }) });
    const id = String(res.post.id);
    const { analysisStatus } = res;
    if (analysisStatus === "COMPLETED") suggestionCache.set(id, toSuggestions(res.vocabularySuggestions));
    if (!input.attachments?.some((a) => a.file)) return { post: toPost(res.post), analysisStatus };
    try {
      await uploadFiles(id, input.attachments);
      return { post: await postService.getPostById(id), analysisStatus };
    } catch (e) {
      return { post: toPost(res.post), analysisStatus, attachmentError: e instanceof Error ? e.message : "The files could not be uploaded." };
    }
  },
  /**
   * The API replaces the whole post on update, so the current values are read first and merged.
   * `fromFeedback`: the change is a correction from the feedback, so the feedback still fits the text.
   */
  async updatePost(id: string, patch: Partial<Post>, { fromFeedback = false }: { fromFeedback?: boolean } = {}): Promise<Post> {
    const prevRes = await api<PostResponse>(`/api/posts/${id}`);
    const prev = toPost(prevRes);
    const next = { title: patch.title ?? prev.title, content: patch.content ?? prev.content, categoryId: patch.categoryId !== undefined ? patch.categoryId : prev.categoryId, isPublished: patch.isPublished ?? prev.isPublished };
    await api<PostResponse>(`/api/posts/${id}`, { method: "PUT", json: body(next) });
    if (patch.attachments) {
      const keep = new Set(patch.attachments.filter((a) => !a.file).map((a) => a.id));
      for (const m of prevRes.media) if (!keep.has(String(m.id))) await api<void>(`/api/posts/${id}/media/${m.id}`, { method: "DELETE" });
      await uploadFiles(id, patch.attachments);
    }
    // The API does not record that feedback is stale, so remember it in this browser.
    if (!fromFeedback && prev.status === "analyzed" && (next.title !== prev.title || next.content !== prev.content)) outdatedPosts.add(id);
    return postService.getPostById(id);
  },
  async deletePost(id: string): Promise<void> {
    await api<void>(`/api/posts/${id}`, { method: "DELETE" });
    outdatedPosts.remove(id);
    suggestionCache.remove(id);
  },
};
