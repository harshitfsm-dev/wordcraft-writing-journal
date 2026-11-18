import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, BookmarkCheck, ChevronDown, Copy, FilePlus2, Loader2, Pencil, PenLine, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useFeedback, usePost, usePostMutations, useSavedVocab, useVocabMutations } from "@/hooks/useData";
import { EmptyState, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Icons, SectionTitle, SentenceCard, VocabularyCard } from "@/components/feedback/FeedbackSections";
import { copy } from "@/utils/browserActions";
import { stripHtml } from "@/utils/text";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/feedback/$id")({
  head: () => pageMeta("Writing feedback", "Your improved version, vocabulary and sentence suggestions."),
  component: FeedbackPage,
});

function FeedbackPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const post = usePost(id);
  const fb = useFeedback(id);
  const m = usePostMutations();
  const saved = useSavedVocab();
  const vm = useVocabMutations();
  const savedSet = new Set((saved.data ?? []).map((w) => w.word.toLowerCase()));
  const [view, setView] = useState<"improved" | "original">("improved");
  const [expanded, setExpanded] = useState(true);

  if (post.isLoading || fb.isLoading) return <Spinner label="Loading feedback…" />;
  if (!post.data || !fb.data)
    return <EmptyState icon={<Sparkles />} title="No feedback yet" text="Submit this entry for review to get writing feedback."
      action={<Button variant="gold" asChild><Link to="/posts">Back to My Posts</Link></Button>} />;

  const p = post.data;
  const f = fb.data;
  const copyFull = () => copy(`${f.improvedVersion.title}\n\n${stripHtml(f.improvedVersion.content)}`, "Improved version copied");

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" asChild><Link to="/posts"><ArrowLeft /> Back to My Posts</Link></Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link to="/edit/$id" params={{ id }}><Pencil /> Edit Original Post</Link></Button>
          <Button variant="outline" onClick={copyFull}><Copy /> Copy Full Improved Version</Button>
          <Button variant="outline" disabled={f.saved || m.saveFeedback.isPending}
            onClick={async () => { await m.saveFeedback.mutateAsync(id); toast.success("Feedback saved to your library"); }}>
            <BookmarkCheck /> {f.saved ? "Feedback Saved" : "Save Feedback"}
          </Button>
          <Button variant="gold" asChild><Link to="/new"><PenLine /> Create Another Entry</Link></Button>
        </div>
      </div>

      <header className="relative overflow-hidden rounded-3xl bg-navy px-8 py-12 sm:px-12">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold/20 blur-3xl" />
        <p className="flex items-center gap-2 text-sm font-medium text-gold"><Sparkles className="h-4 w-4" /> Your personal writing coach</p>
        <h1 className="mt-3 font-serif text-4xl font-bold !text-navy-foreground sm:text-5xl">Your writing, improved.</h1>
        <p className="mt-3 max-w-xl text-sidebar-foreground">Explore new ways to express your thoughts and become a stronger writer.</p>
        <div className="mt-6 flex flex-wrap gap-6 text-sm text-navy-foreground">
          <span><b className="text-2xl text-gold">{f.vocabulary.length}</b> new words</span>
          <span><b className="text-2xl text-gold">{f.sentenceImprovements.length}</b> sentence upgrades</span>
        </div>
      </header>

      {p.feedbackOutdated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/40 bg-gold-soft/50 p-4 text-sm text-navy">
          <span>This feedback is outdated — you edited the entry after it was analyzed.</span>
          <Button size="sm" variant="gold" disabled={m.analyze.isPending}
            onClick={async () => { await m.analyze.mutateAsync(id); toast.success("Fresh feedback is ready"); }}>
            {m.analyze.isPending ? <Loader2 className="animate-spin" /> : <RefreshCw />} {m.analyze.isPending ? "Analyzing your writing..." : "Analyze again"}
          </Button>
        </div>
      )}

      <section>
        <SectionTitle n={1} icon={<Icons.Wand2 className="h-5 w-5" />} title="Your improved version"
          text="Here's how your writing could look with better vocabulary, sentence flow, and structure while keeping your original meaning." />
        <div className="surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
            <Tabs value={view} onValueChange={(v) => setView(v as typeof view)}>
              <TabsList><TabsTrigger value="improved">Improved</TabsTrigger><TabsTrigger value="original">View Original</TabsTrigger></TabsList>
            </Tabs>
            <div className="flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={copyFull}><Copy /> Copy</Button>
              <Button size="sm" variant="ghost" onClick={() => navigate({ to: "/new", search: { from: id } })}><FilePlus2 /> Use as New Draft</Button>
              <Button size="sm" variant="ghost" onClick={() => setExpanded((e) => !e)}>
                <ChevronDown className={cn("transition", expanded && "rotate-180")} /> {expanded ? "Collapse" : "Expand"}
              </Button>
            </div>
          </div>
          <div className={cn("relative px-6 py-8 sm:px-12", !expanded && "max-h-56 overflow-hidden")}>
            {view === "improved" ? (
              <>
                {f.improvedVersion.title !== p.title && <p className="mb-1 text-sm text-muted-foreground line-through">{p.title}</p>}
                <h3 className="mb-6 font-serif text-3xl font-bold">{f.improvedVersion.title}</h3>
                <div className="prose-ink" dangerouslySetInnerHTML={{ __html: f.improvedVersion.content }} />
                <p className="mt-6 text-xs text-muted-foreground"><span className="mark-gold">Highlighted</span> words are upgrades to your original text.</p>
              </>
            ) : (
              <>
                <h3 className="mb-6 font-serif text-3xl font-bold">{p.title}</h3>
                <div className="prose-ink" dangerouslySetInnerHTML={{ __html: p.content }} />
              </>
            )}
            {!expanded && <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-card to-transparent" />}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle n={2} icon={<Icons.BookOpen className="h-5 w-5" />} title="Level up your vocabulary"
          text="Discover words you could have used to make your writing more expressive and precise. Tap the bookmark to save a word to My Vocabulary." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {f.vocabulary.map((v) => {
            const isSaved = savedSet.has(v.word.toLowerCase());
            return <VocabularyCard key={v.word} v={v} saved={isSaved} onToggleSave={async () => {
              if (isSaved) { await vm.remove.mutateAsync(v.word); toast.success(`"${v.word}" removed from My Vocabulary`); }
              else { await vm.save.mutateAsync({ v, postId: id }); toast.success(`"${v.word}" saved to My Vocabulary`); }
            }} />;
          })}
        </div>
      </section>

      <section>
        <SectionTitle n={3} icon={<Icons.Lightbulb className="h-5 w-5" />} title="Write it better"
          text="Small changes in sentence structure can make your writing clearer and more impactful." />
        <div className="space-y-4">
          {f.sentenceImprovements.map((s, i) => <SentenceCard key={i} s={s} i={i} />)}
        </div>
      </section>
    </div>
  );
}
