import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Pencil, RefreshCw, Sparkles } from "lucide-react";
import { useCategories, useFeedback, usePost } from "@/hooks/useData";
import { EmptyState, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useGetFeedback } from "@/components/feedback/useGetFeedback";
import { WordIdeas } from "@/components/feedback/WordIdeas";
import { WritingCoach } from "@/components/feedback/WritingCoach";
import { findCorrections } from "@/utils/corrections";
import { countWords, formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/feedback/$id")({
  head: () => pageMeta("Writing feedback", "Your corrections, improved version and words to try."),
  component: FeedbackPage,
});

function FeedbackPage() {
  const { id } = Route.useParams();
  const post = usePost(id);
  const fb = useFeedback(id);
  const cats = useCategories();
  const getFeedback = useGetFeedback();
  const p = post.data, f = fb.data;
  const corrections = useMemo(() => (p && f ? findCorrections(p, f) : []), [p, f]);

  if (post.isLoading || fb.isLoading) return <Spinner label="Loading feedback…" />;
  if (!p) return <EmptyState icon={<Sparkles />} title="Entry not found" text="It may have been deleted." action={<Button asChild><Link to="/posts">Back to My Posts</Link></Button>} />;
  if (!f)
    return <EmptyState icon={<Sparkles />} title="No feedback yet" text="Get corrections and better wording for this entry."
      action={<Button variant="gold" disabled={getFeedback.pending} onClick={() => void getFeedback.run(id)}>
        {getFeedback.pending ? <Loader2 className="animate-spin" /> : <Sparkles />} {getFeedback.pending ? "Reading your entry…" : "Get feedback"}
      </Button>} />;

  const category = cats.data?.find((c) => c.id === p.categoryId);

  return (
    <div className="space-y-12">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" asChild><Link to="/posts/$id" params={{ id }}><ArrowLeft /> Back to entry</Link></Button>
          <Button variant="outline" asChild><Link to="/edit/$id" params={{ id }}><Pencil /> Edit entry</Link></Button>
        </div>

        <header className="on-navy grid gap-8 rounded-2xl px-6 py-8 sm:px-10 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="text-sm font-medium text-sidebar-foreground">Writing feedback</p>
            <h1 className="mt-2 max-w-3xl text-3xl font-extrabold tracking-tight !text-navy-foreground sm:text-4xl">{p.title}</h1>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-sidebar-foreground">
              {category && <span>{category.name}</span>}<span>{formatDate(p.createdAt)}</span><span>{countWords(p.content)} words</span>
            </p>
          </div>
          {corrections.length > 0 && (
            <p className="text-sidebar-foreground">
              <b className="mr-2 text-6xl font-extrabold tracking-tight text-gold tabular-nums">{corrections.length}</b>
              {corrections.length === 1 ? "correction" : "corrections"}
            </p>
          )}
        </header>

        {p.feedbackOutdated && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gold-soft p-4 text-sm font-medium text-gold-foreground">
            <span>You edited this entry after getting feedback. Only corrections that still fit your text are shown.</span>
            <Button size="sm" disabled={getFeedback.pending} onClick={() => void getFeedback.run(id)}>
              {getFeedback.pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} {getFeedback.pending ? "Reading your entry…" : "Get new feedback"}
            </Button>
          </div>
        )}
      </div>

      <WritingCoach key={f.improvedVersion.content} post={p} feedback={f} corrections={corrections} />
      {f.vocabulary.length > 0 && <WordIdeas words={f.vocabulary} postId={id} />}
    </div>
  );
}
