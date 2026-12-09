import type { WritingFeedback } from "@/types";
import { outdatedPosts, savedFeedback, suggestionCache } from "@/utils/suggestionCache";
import { api } from "./apiClient";
import { isAnalyzed, postService, toSuggestions, type PostResponse, type PostSubmissionResponse } from "./postService";
/** Builds feedback from a post the API has analyzed. Vocabulary comes from suggestions cached in this browser. */
function toFeedback(r: PostResponse): WritingFeedback {
  const id = String(r.id);
  return {
    postId: id,
    improvedVersion: { title: r.aiImprovedTitle ?? r.title, content: r.aiImprovedDescription ?? r.description },
    vocabulary: suggestionCache.get(id),
    sentenceImprovements: r.improvedSentences.map((s) => ({ original: s.original, improved: s.improved, explanation: "" })),
    saved: savedFeedback.has(id),
    createdAt: r.updatedAt,
  };
}
export const writingFeedbackService = {
  /** Runs the AI analysis again and replaces the saved improved text and sentences. */
  async generateFeedback(postId: string): Promise<WritingFeedback> {
    const res = await api<PostSubmissionResponse>(`/api/posts/${postId}/analyze`, { method: "POST" });
    suggestionCache.set(postId, toSuggestions(res.vocabularySuggestions));
    outdatedPosts.remove(postId);
    return toFeedback(res.post);
  },
  async getFeedbackByPostId(postId: string): Promise<WritingFeedback | null> {
    const r = await api<PostResponse>(`/api/posts/${postId}`);
    return isAnalyzed(r) ? toFeedback(r) : null;
  },
  /** Feedback for many entries at once, used by bulk exports. */
  async getFeedbackByPostIds(postIds: string[]): Promise<WritingFeedback[]> {
    const ids = new Set(postIds);
    const all = await postService.getPosts();
    const withFeedback = all.filter((p) => ids.has(p.id) && p.status === "analyzed");
    return Promise.all(withFeedback.map((p) => writingFeedbackService.getFeedbackByPostId(p.id))).then((l) => l.flatMap((f) => (f ? [f] : [])));
  },
  async saveFeedback(postId: string): Promise<void> {
    savedFeedback.add(postId);
  },
};
