import type { WritingFeedback } from "@/types";
import { generateMockFeedback } from "@/data/mockFeedback";
import { db } from "@/utils/storage";
import { delay } from "@/utils/text";
import { postService } from "./postService";

/** Mock service. A backend team can swap generateFeedback for a real API call. */
export const writingFeedbackService = {
  async generateFeedback(postId: string): Promise<WritingFeedback> {
    const post = await postService.getPostById(postId);
    await delay(1800);
    const fb = generateMockFeedback(post.id, post.title, post.content);
    db.setFeedback([...db.feedback().filter((f) => f.postId !== postId), fb]);
    await postService.updatePost(postId, { status: "analyzed", feedbackOutdated: false });
    return fb;
  },
  async getFeedbackByPostId(postId: string): Promise<WritingFeedback | null> {
    await delay(250);
    return db.feedback().find((f) => f.postId === postId) ?? null;
  },
  async saveFeedback(postId: string): Promise<void> {
    await delay(250);
    db.setFeedback(db.feedback().map((f) => (f.postId === postId ? { ...f, saved: true } : f)));
  },
};
