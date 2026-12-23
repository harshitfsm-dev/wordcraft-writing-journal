import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { usePostMutations } from "@/hooks/useData";

/** Asks the API for feedback on an entry, then opens it. */
export function useGetFeedback() {
  const navigate = useNavigate();
  const { analyze } = usePostMutations();
  return {
    pending: analyze.isPending,
    async run(id: string) {
      try {
        await analyze.mutateAsync(id);
        toast.success("Your feedback is ready");
        await navigate({ to: "/feedback/$id", params: { id } });
      } catch (err) {
        toast.error((err as Error).message);
      }
    },
  };
}
