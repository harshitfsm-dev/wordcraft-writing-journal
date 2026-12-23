import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { PageHeader } from "@/components/common";
import { PostEditor } from "@/components/editor/PostEditor";
import { pageMeta } from "@/lib/seo";
import { useFeedback, usePost } from "@/hooks/useData";
import { Spinner } from "@/components/common";

export const Route = createFileRoute("/_authenticated/new")({
  validateSearch: z.object({ from: z.string().optional() }),
  head: () => pageMeta("New entry", "Write a new journal entry, blog or note."),
  component: NewEntry,
});

function NewEntry() {
  const { from } = Route.useSearch();
  // "Use improved version as new draft" passes the source post id.
  const fbQuery = useFeedback(from ?? "");
  const srcQuery = usePost(from ?? "");
  if (from && (fbQuery.isLoading || srcQuery.isLoading)) return <Spinner label="Loading the improved version…" />;
  const fb = fbQuery.data ?? undefined;
  const src = srcQuery.data;
  const initial = fb
    ? { title: fb.improvedVersion.title, content: fb.improvedVersion.content.replace(/<\/?mark>/g, ""), categoryId: src?.categoryId ?? null }
    : undefined;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Create a new entry" subtitle="Put your thoughts into words. We'll help you make them better." />
      <PostEditor key={from ?? "blank"} initial={initial} />
    </div>
  );
}
