import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, FileDown, FileX, Loader2, MoreHorizontal, Pencil, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCategories, usePost, usePostMutations } from "@/hooks/useData";
import { CategoryBadge, ConfirmDialog, EmptyState, Spinner, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useGetFeedback } from "@/components/feedback/useGetFeedback";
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
  const getFeedback = useGetFeedback();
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
        <div className="flex gap-2">
          <Button variant="outline" asChild><Link to="/edit/$id" params={{ id }}><Pencil /> Edit</Link></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon" variant="outline" aria-label="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => void downloadEntryMarkdown(p, category)}><FileDown /> Download Markdown</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setConfirm(true)}><Trash2 /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <CategoryBadge category={category} />
        <StatusBadge post={p} />
      </div>
      <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">{p.title}</h1>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span>{formatDate(p.createdAt)}</span>
        {formatDate(p.updatedAt) !== formatDate(p.createdAt) && <span>Edited {formatDate(p.updatedAt)}</span>}
        <span>{words} words</span><span>{readingTime(words)}</span>
      </p>
      <div className="my-8 h-px bg-border" />
      <div className="prose-ink" dangerouslySetInnerHTML={{ __html: p.content || "<p><em>This entry is empty.</em></p>" }} />
      {!!p.attachments?.length && (
        <section className="mt-10 border-t border-border pt-6">
          <h2 className="mb-4 text-xl font-bold">Attachments</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {p.attachments.map((attachment) => <PostAttachmentItem key={attachment.id} attachment={attachment} />)}
          </div>
        </section>
      )}

      {/* After reading comes improving, so this sits where the entry ends. */}
      {words > 0 && (
        <section className="on-navy mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
          <div className="max-w-md">
            <h2 className="text-xl font-bold !text-navy-foreground">
              {p.status === "draft" ? "See how to improve this entry" : p.feedbackOutdated ? "You've edited this since your last feedback" : "Your feedback is ready"}
            </h2>
            <p className="mt-1 text-sm text-sidebar-foreground">
              {p.status === "draft" ? "Get corrections marked in your own text. It can take up to a minute."
                : p.feedbackOutdated ? "Get new feedback to match what you've written." : "Go over the corrections and keep the ones you like."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {p.status === "analyzed" && p.feedbackOutdated && <Button className="bg-navy-2 hover:bg-sidebar-border" asChild><Link to="/feedback/$id" params={{ id }}>See the old one</Link></Button>}
            {p.status === "analyzed" && !p.feedbackOutdated ? (
              <Button variant="gold" asChild><Link to="/feedback/$id" params={{ id }}><Sparkles /> See feedback</Link></Button>
            ) : (
              <Button variant="gold" disabled={getFeedback.pending} onClick={() => void getFeedback.run(id)}>
                {getFeedback.pending ? <Loader2 className="animate-spin" /> : p.status === "draft" ? <Sparkles /> : <RefreshCw />}
                {getFeedback.pending ? "Reading your entry…" : p.status === "draft" ? "Get feedback" : "Get new feedback"}
              </Button>
            )}
          </div>
        </section>
      )}

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Delete this entry?" description="This entry and its feedback will be permanently removed."
        onConfirm={async () => { await remove.mutateAsync(id); toast.success("Entry deleted"); navigate({ to: "/posts" }); }} />
    </article>
  );
}
