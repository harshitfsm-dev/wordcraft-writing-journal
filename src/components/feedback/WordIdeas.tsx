import { Bookmark, BookmarkCheck, Volume2 } from "lucide-react";
import { toast } from "sonner";
import type { VocabularySuggestion } from "@/types";
import { useSavedVocab, useVocabMutations } from "@/hooks/useData";
import { Button } from "@/components/ui/button";
import { pronounce } from "@/utils/browserActions";

/** Stronger words for ones in the entry, to save to My Vocabulary. */
export function WordIdeas({ words, postId }: { words: VocabularySuggestion[]; postId: string }) {
  const saved = useSavedVocab();
  const m = useVocabMutations();
  const savedSet = new Set((saved.data ?? []).map((w) => w.word.toLowerCase()));

  async function toggle(v: VocabularySuggestion, isSaved: boolean) {
    try {
      if (isSaved) await m.remove.mutateAsync(v.word);
      else await m.save.mutateAsync({ v, postId });
      toast.success(isSaved ? `"${v.word}" removed from My Vocabulary` : `"${v.word}" saved to My Vocabulary`);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <section>
      <h2 className="text-2xl font-bold">Words to try</h2>
      <p className="mt-1 text-muted-foreground">Save the ones you like. This list only shows until you close the tab.</p>
      <ul className="surface mt-4 divide-y px-5 sm:px-6">
        {words.map((v) => {
          const isSaved = savedSet.has(v.word.toLowerCase());
          return (
            <li key={v.word} className="flex items-center gap-2 py-3">
              <p className="min-w-0 flex-1 font-serif text-xl">
                <span className="text-muted-foreground line-through decoration-destructive/50">{v.originalWord}</span>{" "}
                <span className="ml-2 font-medium">{v.word}</span>
              </p>
              <Button size="icon" variant="ghost" aria-label={`Hear "${v.word}"`} onClick={() => pronounce(v.word)}><Volume2 /></Button>
              <Button size="sm" variant="outline" aria-pressed={isSaved} onClick={() => void toggle(v, isSaved)}>
                {isSaved ? <BookmarkCheck /> : <Bookmark />} {isSaved ? "Saved" : "Save"}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
