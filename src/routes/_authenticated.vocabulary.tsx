import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookMarked, Copy, Search, Sparkles, Trash2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { useSavedVocab, useVocabMutations } from "@/hooks/useData";
import { EmptyState, PageHeader, Spinner } from "@/components/common";
import { copy } from "@/components/feedback/FeedbackSections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";
import type { SavedWord } from "@/types";
import { VocabularyPracticeDialog } from "@/components/vocabulary/VocabularyPracticeDialog";

export const Route = createFileRoute("/_authenticated/vocabulary")({
  head: () => pageMeta("My Vocabulary", "Practice your saved words with personalized AI example sentences for your writing context."),
  component: VocabularyPage,
});

function VocabularyPage() {
  const q = useSavedVocab();
  const vm = useVocabMutations();
  const [search, setSearch] = useState("");
  const [practiceWord, setPracticeWord] = useState<SavedWord | null>(null);
  const list = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data ?? []).filter((w) => !s || w.word.toLowerCase().includes(s) || w.meaning.toLowerCase().includes(s));
  }, [q.data, search]);

  if (q.isLoading) return <Spinner label="Loading your words…" />;

  return (
    <div>
      <PageHeader title="My Vocabulary" subtitle={`${q.data?.length ?? 0} saved words to weave into your writing.`} />
      {!q.data?.length ? (
        <EmptyState icon={<BookMarked />} title="No saved words yet"
          text="Open the feedback on any analyzed entry and tap the bookmark on a word you'd like to keep."
          action={<Button variant="gold" asChild><Link to="/posts">Go to My Posts</Link></Button>} />
      ) : (
        <>
          <div className="relative mb-6 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search saved words…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {list.length === 0 && <p className="text-muted-foreground">No words match "{search}".</p>}
          <div className="grid gap-5 lg:grid-cols-2">
            {list.map((w) => (
              <article key={w.id} className="surface p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-3xl font-bold">{w.word}</h2>
                    <p className="text-xs font-medium uppercase tracking-wide text-gold">{w.partOfSpeech}</p>
                  </div>
                  <div className="flex">
                    <Button size="icon" variant="ghost" aria-label="Pronounce" onClick={() => {
                      if ("speechSynthesis" in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(w.word));
                      else toast.info("Pronunciation isn't supported in this browser.");
                    }}><Volume2 /></Button>
                    <Button size="icon" variant="ghost" aria-label="Copy word" onClick={() => copy(w.word, `"${w.word}" copied`)}><Copy /></Button>
                    <Button size="icon" variant="ghost" aria-label="Remove word" onClick={async () => { await vm.remove.mutateAsync(w.word); toast.success(`"${w.word}" removed`); }}><Trash2 /></Button>
                  </div>
                </div>
                <p className="mt-3">{w.meaning}</p>
                {w.originalWord && <p className="mt-2 text-sm text-muted-foreground">Use instead of <span className="rounded bg-secondary px-1.5 py-0.5">{w.originalWord}</span></p>}
                <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-subtle">How to use it</p>
                <ul className="space-y-2">
                  {w.examples.map((ex, i) => (
                    <li key={i} className="border-l-2 border-gold pl-3 font-serif italic text-muted-foreground">“{ex}”</li>
                  ))}
                </ul>
                <Button variant="outline" className="mt-5" onClick={() => setPracticeWord(w)}><Sparkles />Practice with AI</Button>
                <p className="mt-5 text-xs text-muted-foreground">
                  Saved {formatDate(w.savedAt)}
                  {w.sourcePostId && <> · <Link to="/feedback/$id" params={{ id: w.sourcePostId }} className="text-navy underline-offset-2 hover:underline">from this entry's feedback</Link></>}
                </p>
              </article>
            ))}
          </div>
        </>
      )}
      {practiceWord && <VocabularyPracticeDialog key={practiceWord.id} word={practiceWord} onClose={() => setPracticeWord(null)} />}
    </div>
  );
}
