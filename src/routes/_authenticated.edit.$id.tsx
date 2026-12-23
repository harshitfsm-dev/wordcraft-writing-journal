import { createFileRoute, Link } from "@tanstack/react-router";
import { FileX } from "lucide-react";
import { EmptyState, PageHeader, Spinner } from "@/components/common";
import { PostEditor } from "@/components/editor/PostEditor";
import { Button } from "@/components/ui/button";
import { usePost } from "@/hooks/useData";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/edit/$id")({
  head: () => pageMeta("Edit entry", "Keep refining your entry."),
  component: EditEntry,
});

function EditEntry() {
  const { id } = Route.useParams();
  const post = usePost(id);
  if (post.isLoading) return <Spinner />;
  if (!post.data) return <EmptyState icon={<FileX />} title="Entry not found" action={<Button asChild><Link to="/posts">Back to My Posts</Link></Button>} />;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={post.data.status === "draft" ? "Continue your draft" : "Edit entry"} subtitle="Refine your words — every revision makes you stronger." />
      <PostEditor key={post.data.id} post={post.data} />
    </div>
  );
}
