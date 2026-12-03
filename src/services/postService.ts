import type { Post, PostFilters } from "@/types";
import { db } from "@/utils/storage";
import { countWords, delay, stripHtml, uid } from "@/utils/text";
import { authService } from "./authService";

export type PostInput = Pick<Post, "title" | "content" | "categoryId"> & { attachments?: Post["attachments"] };

export function filterPosts(posts: Post[], f: PostFilters): Post[] {
  let out = [...posts];
  const q = f.search?.trim().toLowerCase();
  if (q) out = out.filter((p) => p.title.toLowerCase().includes(q) || stripHtml(p.content).toLowerCase().includes(q));
  if (f.categoryId && f.categoryId !== "all") out = out.filter((p) => (f.categoryId === "none" ? !p.categoryId : p.categoryId === f.categoryId));
  if (f.from) out = out.filter((p) => p.createdAt.slice(0, 10) >= f.from!);
  if (f.to) out = out.filter((p) => p.createdAt.slice(0, 10) <= f.to!);
  const sort = f.sort ?? "newest";
  out.sort((a, b) => {
    if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
    if (sort === "updated") return b.updatedAt.localeCompare(a.updatedAt);
    if (sort === "words") return countWords(b.content) - countWords(a.content);
    return b.createdAt.localeCompare(a.createdAt);
  });
  return out;
}

export const postService = {
  async getPosts(): Promise<Post[]> {
    await delay(200);
    const userId = authService.currentUserId();
    return db.posts().filter((p) => p.userId === userId);
  },
  async getPostsByFilters(f: PostFilters): Promise<Post[]> {
    return filterPosts(await postService.getPosts(), f);
  },
  async getPostById(id: string): Promise<Post> {
    await delay(200);
    const p = db.posts().find((x) => x.id === id && x.userId === authService.currentUserId());
    if (!p) throw new Error("Post not found");
    return p;
  },
  async createPost(input: PostInput): Promise<Post> {
    await delay(300);
    const now = new Date().toISOString();
    const post: Post = { ...input, attachments: input.attachments ?? [], id: uid(), userId: authService.currentUserId(), status: "draft", feedbackOutdated: false, createdAt: now, updatedAt: now };
    db.setPosts([post, ...db.posts()]);
    return post;
  },
  async updatePost(id: string, patch: Partial<Post>): Promise<Post> {
    await delay(300);
    const all = db.posts();
    const i = all.findIndex((p) => p.id === id);
    const prev = all[i];
    if (!prev) throw new Error("Post not found");
    const contentChanged = (patch.content !== undefined && patch.content !== prev.content) || (patch.title !== undefined && patch.title !== prev.title);
    const next: Post = {
      ...prev,
      ...patch,
      feedbackOutdated: patch.feedbackOutdated ?? (prev.status === "analyzed" && contentChanged ? true : prev.feedbackOutdated),
      updatedAt: new Date().toISOString(),
    };
    all[i] = next;
    db.setPosts(all);
    return next;
  },
  async deletePost(id: string): Promise<void> {
    await delay(250);
    db.setPosts(db.posts().filter((p) => p.id !== id));
    db.setFeedback(db.feedback().filter((f) => f.postId !== id));
  },
};
