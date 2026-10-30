import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { categoryService, type CategoryInput, type DeleteMode } from "@/services/categoryService";
import { postService, type PostInput } from "@/services/postService";
import { writingFeedbackService } from "@/services/writingFeedbackService";
import type { Post } from "@/types";

export const useCategories = () => useQuery({ queryKey: ["categories"], queryFn: categoryService.getCategories });
export const usePosts = () => useQuery({ queryKey: ["posts"], queryFn: postService.getPosts });
export const usePost = (id: string) => useQuery({ queryKey: ["post", id], queryFn: () => postService.getPostById(id), retry: false });
export const useFeedback = (id: string) => useQuery({ queryKey: ["feedback", id], queryFn: () => writingFeedbackService.getFeedbackByPostId(id) });

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useCategoryMutations() {
  const inv = useInvalidate();
  return {
    create: useMutation({ mutationFn: (i: CategoryInput) => categoryService.createCategory(i), onSuccess: inv }),
    update: useMutation({ mutationFn: ({ id, input }: { id: string; input: CategoryInput }) => categoryService.updateCategory(id, input), onSuccess: inv }),
    remove: useMutation({ mutationFn: ({ id, mode }: { id: string; mode: DeleteMode }) => categoryService.deleteCategory(id, mode), onSuccess: inv }),
  };
}

export function usePostMutations() {
  const inv = useInvalidate();
  return {
    create: useMutation({ mutationFn: (i: PostInput) => postService.createPost(i), onSuccess: inv }),
    update: useMutation({ mutationFn: ({ id, patch }: { id: string; patch: Partial<Post> }) => postService.updatePost(id, patch), onSuccess: inv }),
    remove: useMutation({ mutationFn: (id: string) => postService.deletePost(id), onSuccess: inv }),
    analyze: useMutation({ mutationFn: (id: string) => writingFeedbackService.generateFeedback(id), onSuccess: inv }),
    saveFeedback: useMutation({ mutationFn: (id: string) => writingFeedbackService.saveFeedback(id), onSuccess: inv }),
  };
}
