import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { categoryService, type CategoryInput } from "@/services/categoryService";
import { postService, type PostInput } from "@/services/postService";
import { writingFeedbackService } from "@/services/writingFeedbackService";
import { vocabularyService } from "@/services/vocabularyService";
import { speakingService, type SessionSubmission } from "@/services/speakingService";
import { chatService } from "@/services/chatService";
import type { CategoryType, ChatTurn, Post, PostFilters, VocabularySuggestion } from "@/types";

/** Writing categories by default; the speaking pages ask for "SPEAKING". */
export const useCategories = (type: CategoryType = "WRITING") =>
  useQuery({ queryKey: [...keys.categories, type], queryFn: () => categoryService.getCategories(type) });
export const usePosts = () => useQuery({ queryKey: keys.posts, queryFn: postService.getPosts });
/** Entries matching the filters, searched by the API. Keeps the previous list on screen while refetching. */
export const usePostSearch = (filters: PostFilters) =>
  useQuery({ queryKey: [...keys.posts, "search", filters], queryFn: () => postService.getPostsByFilters(filters), placeholderData: keepPreviousData });
export const usePost = (id: string) => useQuery({ queryKey: [...keys.post, id], queryFn: () => postService.getPostById(id), retry: false, enabled: !!id });
export const useFeedback = (id: string) => useQuery({ queryKey: [...keys.feedback, id], queryFn: () => writingFeedbackService.getFeedbackByPostId(id), enabled: !!id });

/** Shared query roots; each mutation refreshes only the data it can change. */
const keys = { categories: ["categories"], posts: ["posts"], post: ["post"], feedback: ["feedback"], vocab: ["vocab"], speaking: ["speaking"], chat: ["chat"] } as const;
type Root = keyof typeof keys;

function useInvalidate(...roots: Root[]) {
  const qc = useQueryClient();
  return () => Promise.all(roots.map((r) => qc.invalidateQueries({ queryKey: keys[r] })));
}

export function useCategoryMutations() {
  // Deleting a category can reassign or remove entries and their feedback, and unlink speaking sessions.
  const inv = useInvalidate("categories", "posts", "post", "feedback", "speaking");
  return {
    create: useMutation({ mutationFn: (i: CategoryInput) => categoryService.createCategory(i), onSuccess: inv }),
    update: useMutation({ mutationFn: ({ id, input }: { id: string; input: CategoryInput }) => categoryService.updateCategory(id, input), onSuccess: inv }),
    remove: useMutation({ mutationFn: (id: string) => categoryService.deleteCategory(id), onSuccess: inv }),
  };
}

export function usePostMutations() {
  const inv = useInvalidate("posts", "post", "feedback");
  return {
    /** Saves a new draft without asking for AI analysis. */
    create: useMutation({ mutationFn: (i: PostInput) => postService.submitPost(i, { analyze: false }), onSuccess: inv }),
    submit: useMutation({ mutationFn: (i: PostInput) => postService.submitPost(i), onSuccess: inv }),
    update: useMutation({ mutationFn: ({ id, patch, fromFeedback }: { id: string; patch: Partial<Post>; fromFeedback?: boolean }) => postService.updatePost(id, patch, { fromFeedback: !!fromFeedback }), onSuccess: inv }),
    remove: useMutation({ mutationFn: (id: string) => postService.deletePost(id), onSuccess: inv }),
    analyze: useMutation({ mutationFn: (id: string) => writingFeedbackService.generateFeedback(id), onSuccess: inv }),
  };
}

export const useSavedVocab = () => useQuery({ queryKey: keys.vocab, queryFn: vocabularyService.getSaved });
export function useVocabMutations() {
  const inv = useInvalidate("vocab");
  return {
    save: useMutation({ mutationFn: ({ v, postId }: { v: VocabularySuggestion; postId: string | null }) => vocabularyService.save(v, postId), onSuccess: inv }),
    remove: useMutation({ mutationFn: (word: string) => vocabularyService.remove(word), onSuccess: inv }),
    add: useMutation({ mutationFn: ({ word, note }: { word: string; note: string }) => vocabularyService.add(word, note), onSuccess: inv }),
    regenerate: useMutation({ mutationFn: (id: string) => vocabularyService.regenerate(id), onSuccess: inv }),
    removeById: useMutation({ mutationFn: (id: string) => vocabularyService.removeById(id), onSuccess: inv }),
  };
}

export const useSpeakingSessions = (categoryId?: string) =>
  useQuery({ queryKey: [...keys.speaking, "list", categoryId ?? "all"], queryFn: () => speakingService.getSessions({ categoryId, size: 100 }) });
export const useSpeakingSession = (id: string) =>
  useQuery({ queryKey: [...keys.speaking, "session", id], queryFn: () => speakingService.getSession(id), retry: false, enabled: !!id });

export function useSpeakingMutations() {
  // Sessions change the speaking category counts too.
  const inv = useInvalidate("speaking", "categories");
  return {
    submit: useMutation({ mutationFn: (s: SessionSubmission) => speakingService.submitSession(s), onSuccess: inv }),
    reanalyze: useMutation({ mutationFn: (id: string) => speakingService.reanalyze(id), onSuccess: inv }),
    remove: useMutation({ mutationFn: (id: string) => speakingService.deleteSession(id), onSuccess: inv }),
  };
}

/**
 * The Ask page's conversation. It lives in the query cache, so it survives opening a source and
 * coming back, and is cleared with everything else on sign-out. A reload starts a new one.
 */
export function useChat() {
  const qc = useQueryClient();
  const { data: turns } = useQuery<ChatTurn[]>({ queryKey: keys.chat, queryFn: () => [], initialData: [], enabled: false, staleTime: Infinity, gcTime: Infinity });
  // Does nothing if the turn is gone, e.g. cleared or signed out while waiting.
  const patch = (id: string, change: Partial<ChatTurn>) =>
    qc.setQueryData<ChatTurn[]>(keys.chat, (all) => all?.map((t) => (t.id === id ? { ...t, ...change } : t)));

  async function answer(id: string, question: string) {
    try {
      patch(id, { answer: await chatService.ask(question) });
    } catch (err) {
      patch(id, { error: (err as Error).message });
    }
  }

  return {
    turns,
    waiting: turns.some((t) => !t.answer && !t.error),
    ask(question: string) {
      const turn: ChatTurn = { id: crypto.randomUUID(), question, askedAt: Date.now(), answer: null, error: null };
      qc.setQueryData<ChatTurn[]>(keys.chat, (all) => [...(all ?? []), turn]);
      void answer(turn.id, question);
    },
    retry(turn: ChatTurn) {
      patch(turn.id, { error: null, askedAt: Date.now() });
      void answer(turn.id, turn.question);
    },
    clear: () => qc.setQueryData<ChatTurn[]>(keys.chat, []),
  };
}
