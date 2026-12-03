import { beforeEach, describe, expect, it, vi } from "vitest";
import { authService } from "@/services/authService";
import { categoryService } from "@/services/categoryService";
import { filterPosts, postService } from "@/services/postService";
import { writingFeedbackService } from "@/services/writingFeedbackService";
import { db } from "@/utils/storage";
import type { Post, PostAttachment } from "@/types";

const post = (id: string, date: string, content = "<p>one two</p>"): Post => ({
  id, userId: "u1", title: id, content, categoryId: "c1", status: "draft",
  feedbackOutdated: false, createdAt: `${date}T12:00:00Z`, updatedAt: `${date}T12:00:00Z`,
});

describe("journal behavior before cleanup", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(authService, "currentUserId").mockReturnValue("u1");
  });

  it("filters title and HTML content without mutating the original list", () => {
    const posts = [post("First", "2026-11-01"), post("Second", "2026-11-02", "<p>Hidden needle</p>")];
    expect(filterPosts(posts, { search: " NEEDLE " }).map((p) => p.id)).toEqual(["Second"]);
    expect(filterPosts(posts, { search: " FIRST " }).map((p) => p.id)).toEqual(["First"]);
    expect(posts.map((p) => p.id)).toEqual(["First", "Second"]);
  });

  it("includes both date boundaries and excludes dates outside them", () => {
    const posts = [post("before", "2026-10-31"), post("start", "2026-11-01"), post("end", "2026-11-02"), post("after", "2026-11-03")];
    expect(filterPosts(posts, { from: "2026-11-01", to: "2026-11-02" }).map((p) => p.id)).toEqual(["end", "start"]);
  });

  it("preserves all four sort modes", () => {
    const first = { ...post("first", "2026-11-01", "<p>one two three</p>"), updatedAt: "2026-11-04T12:00:00Z" };
    const second = post("second", "2026-11-02");
    const posts = [first, second];
    expect(filterPosts(posts, {}).map((p) => p.id)).toEqual(["second", "first"]);
    expect(filterPosts(posts, { sort: "oldest" }).map((p) => p.id)).toEqual(["first", "second"]);
    expect(filterPosts(posts, { sort: "updated" }).map((p) => p.id)).toEqual(["first", "second"]);
    expect(filterPosts(posts, { sort: "words" }).map((p) => p.id)).toEqual(["first", "second"]);
  });

  it("filters named categories and uncategorized entries", () => {
    const posts = [post("categorized", "2026-11-01"), { ...post("none", "2026-11-02"), categoryId: null }];
    expect(filterPosts(posts, { categoryId: "c1" }).map((p) => p.id)).toEqual(["categorized"]);
    expect(filterPosts(posts, { categoryId: "none" }).map((p) => p.id)).toEqual(["none"]);
    expect(filterPosts(posts, { categoryId: "all" })).toHaveLength(2);
  });

  it("uncategorizes entries while retaining their feedback", async () => {
    db.setCategories([{ id: "c1", userId: "u1", name: "Notes", description: "", color: "", createdAt: "2026-11-01" }]);
    db.setPosts([post("p1", "2026-11-01")]);
    await writingFeedbackService.generateFeedback("p1");
    await categoryService.deleteCategory("c1", "uncategorize");
    expect(db.categories()).toEqual([]);
    expect(db.posts()[0]?.categoryId).toBeNull();
    expect(db.feedback().map((f) => f.postId)).toEqual(["p1"]);
  });

  it("deletes category entries and their feedback but retains other entries", async () => {
    db.setPosts([post("p1", "2026-11-01"), { ...post("p2", "2026-11-02"), categoryId: "c2" }]);
    await writingFeedbackService.generateFeedback("p1");
    await writingFeedbackService.generateFeedback("p2");
    await categoryService.deleteCategory("c1", "delete-posts");
    expect(db.posts().map((p) => p.id)).toEqual(["p2"]);
    expect(db.feedback().map((f) => f.postId)).toEqual(["p2"]);
  }, 10_000);

  it("marks edited analyzed entries outdated and clears the flag on reanalysis", async () => {
    db.setPosts([post("p1", "2026-11-01")]);
    await writingFeedbackService.generateFeedback("p1");
    expect(db.posts()[0]?.status).toBe("analyzed");
    expect(db.posts()[0]?.feedbackOutdated).toBe(false);
    await postService.updatePost("p1", { title: "Changed" });
    expect(db.posts()[0]?.feedbackOutdated).toBe(true);
    await writingFeedbackService.generateFeedback("p1");
    expect(db.posts()[0]?.feedbackOutdated).toBe(false);
    expect(db.feedback()).toHaveLength(1);
  }, 10_000);

  it("keeps attached file URLs with a post when saved and edited", async () => {
    const attachment: PostAttachment = {
      id: "file-1",
      name: "memory.txt",
      type: "text/plain",
      size: 5,
      dataUrl: "data:text/plain;base64,SGVsbG8=",
    };
    const saved = await postService.createPost({
      title: "A note with a file",
      content: "<p>A few words for this note.</p>",
      categoryId: null,
      attachments: [attachment],
    });

    expect((await postService.getPostById(saved.id)).attachments).toEqual([attachment]);
    const updated = await postService.updatePost(saved.id, { attachments: [] });
    expect(updated.attachments).toEqual([]);
  });
});