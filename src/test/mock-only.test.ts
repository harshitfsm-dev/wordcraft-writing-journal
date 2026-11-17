import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authService } from "@/services/authService";
import { postService } from "@/services/postService";
import { writingFeedbackService } from "@/services/writingFeedbackService";
import { vocabularyService } from "@/services/vocabularyService";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/data/seed";

describe("mock-only workspace", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("persists demo sign-in, feedback, and vocabulary without network requests", async () => {
    const fetchSpy = vi.fn(() => { throw new Error("Mock data must not use the network"); });
    vi.stubGlobal("fetch", fetchSpy);
    const login = authService.login(DEMO_EMAIL, DEMO_PASSWORD);
    await vi.runAllTimersAsync();
    const user = await login;
    expect(authService.getCurrentUser()?.id).toBe(user.id);

    const postsPromise = postService.getPosts();
    await vi.runAllTimersAsync();
    const posts = await postsPromise;
    const post = posts[0];
    expect(post).toBeDefined();
    if (!post) throw new Error("Expected seeded journal entries");
    const feedbackPromise = writingFeedbackService.generateFeedback(post.id);
    await vi.runAllTimersAsync();
    const feedback = await feedbackPromise;
    expect(feedback.postId).toBe(post.id);

    const save = vocabularyService.save({ word: "Elated", partOfSpeech: "Adjective", meaning: "Very happy.", originalWord: "very happy", exampleSentence: "She was elated." }, post.id);
    await vi.runAllTimersAsync();
    await save;
    const savedPromise = vocabularyService.getSaved();
    await vi.runAllTimersAsync();
    expect((await savedPromise)[0]?.word).toBe("Elated");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});