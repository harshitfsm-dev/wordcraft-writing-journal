import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, FileDown, FileX, Pencil, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCategories, usePost, usePostMutations } from "@/hooks/useData";
import { CategoryBadge, ConfirmDialog, EmptyState, Spinner, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { countWords, formatDate, readingTime } from "@/utils/text";
import { pageMeta } from "@/lib/seo";
import { downloadEntryMarkdown } from "@/utils/exportActions";
import { PostAttachmentItem } from "@/components/common/PostAttachmentItem";

export const Route = createFileRoute("/_authenticated/posts/$id")({
  head: () => pageMeta("Entry", "Read your journal entry."),
  component: PostDetail,
});

function PostDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const post = usePost(id);
  const cats = useCategories();
  const { remove } = usePostMutations();
  const [confirm, setConfirm] = useState(false);

  if (post.isLoading) return <Spinner />;
  const p = post.data;
  if (!p) return <EmptyState icon={<FileX />} title="Entry not found" text="It may have been deleted." action={<Button asChild><Link to="/posts">Back to My Posts</Link></Button>} />;
  const words = countWords(p.content);
  const category = cats.data?.find((c) => c.id === p.categoryId) ?? null;

  return (
    <article className="mx-auto max-w-3xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" asChild><Link to="/posts"><ArrowLeft /> My Posts</Link></Button>
        <div className="flex flex-wrap gap-2">
          {p.status === "analyzed" && <Button variant="gold" asChild><Link to="/feedback/$id" params={{ id }}><Sparkles /> View Feedback</Link></Button>}
          <Button variant="outline" asChild><Link to="/edit/$id" params={{ id }}><Pencil /> Edit</Link></Button>
          <Button variant="outline" onClick={() => void downloadEntryMarkdown(p, category)}><FileDown /> Markdown</Button>
          <Button variant="outline" onClick={() => setConfirm(true)}><Trash2 className="text-destructive" /> Delete</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <CategoryBadge category={category} />
        <StatusBadge status={p.status} outdated={p.feedbackOutdated} />
      </div>
      <h1 className="mt-4 font-serif text-4xl font-semibold leading-tight sm:text-5xl">{p.title}</h1>
      <p className="mt-4 text-sm text-muted-foreground">
        Created {formatDate(p.createdAt)} · Updated {formatDate(p.updatedAt)} · {words} words · {readingTime(words)}
      </p>
      <div className="my-8 h-px bg-border" />
      <div className="prose-ink" dangerouslySetInnerHTML={{ __html: p.content || "<p><em>This entry is empty.</em></p>" }} />
      {!!p.attachments?.length && (
        <section className="mt-10 border-t border-border pt-6">
          <h2 className="mb-4 font-sans text-xl font-semibold text-navy">Attachments</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {p.attachments.map((attachment) => <PostAttachmentItem key={attachment.id} attachment={attachment} />)}
          </div>
        </section>
      )}

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Delete this entry?" description="This entry and its feedback will be permanently removed."
        onConfirm={async () => { await remove.mutateAsync(id); toast.success("Entry deleted"); navigate({ to: "/posts" }); }} />
    </article>
  );
}
