import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { categoryService, type CategoryInput } from "@/services/categoryService";
import { postService, type PostInput } from "@/services/postService";
import { writingFeedbackService } from "@/services/writingFeedbackService";
import { vocabularyService } from "@/services/vocabularyService";
import type { Post, PostFilters, VocabularySuggestion } from "@/types";

export const useCategories = () => useQuery({ queryKey: keys.categories, queryFn: categoryService.getCategories });
export const usePosts = () => useQuery({ queryKey: keys.posts, queryFn: postService.getPosts });
/** Entries matching the filters, searched by the API. Keeps the previous list on screen while refetching. */
export const usePostSearch = (filters: PostFilters) =>
  useQuery({ queryKey: [...keys.posts, "search", filters], queryFn: () => postService.getPostsByFilters(filters), placeholderData: keepPreviousData });
export const usePost = (id: string) => useQuery({ queryKey: [...keys.post, id], queryFn: () => postService.getPostById(id), retry: false, enabled: !!id });
export const useFeedback = (id: string) => useQuery({ queryKey: [...keys.feedback, id], queryFn: () => writingFeedbackService.getFeedbackByPostId(id), enabled: !!id });

/** Shared query roots; each mutation refreshes only the data it can change. */
const keys = { categories: ["categories"], posts: ["posts"], post: ["post"], feedback: ["feedback"], vocab: ["vocab"] } as const;
type Root = keyof typeof keys;

function useInvalidate(...roots: Root[]) {
  const qc = useQueryClient();
  return () => Promise.all(roots.map((r) => qc.invalidateQueries({ queryKey: keys[r] })));
}

export function useCategoryMutations() {
  // Deleting a category can reassign or remove entries and their feedback.
  const inv = useInvalidate("categories", "posts", "post", "feedback");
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
    update: useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Partial<Post> }) => postService.updatePost(id, patch), onSuccess: inv }),
    remove: useMutation({ mutationFn: (id: string) => postService.deletePost(id), onSuccess: inv }),
    analyze: useMutation({ mutationFn: (id: string) => writingFeedbackService.generateFeedback(id), onSuccess: inv }),
    saveFeedback: useMutation({ mutationFn: (id: string) => writingFeedbackService.saveFeedback(id), onSuccess: inv }),
  };
}

export const useSavedVocab = () => useQuery({ queryKey: keys.vocab, queryFn: vocabularyService.getSaved });
export function useVocabMutations() {
  const inv = useInvalidate("vocab");
  return {
    save: useMutation({ mutationFn: ({ v, postId }: { v: VocabularySuggestion; postId: string | null }) => vocabularyService.save(v, postId), onSuccess: inv }),
    remove: useMutation({ mutationFn: (word: string) => vocabularyService.remove(word), onSuccess: inv }),
  };
}
