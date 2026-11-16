import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2, Sparkles } from "lucide-react";
import type { SavedWord } from "@/types";
import { generatePracticeSentences } from "@/services/vocabularyPractice.functions";
import { practiceInputSchema } from "@/lib/vocabularyPractice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { copy } from "@/components/feedback/FeedbackSections";

export function VocabularyPracticeDialog({ word, onClose }: { word: SavedWord; onClose: () => void }) {
  const generate = useServerFn(generatePracticeSentences);
  const [context, setContext] = useState("");
  const [sentences, setSentences] = useState<string[]>([]);
  const [resultContext, setResultContext] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    const parsed = practiceInputSchema.safeParse({ word: word.word, meaning: word.meaning, partOfSpeech: word.partOfSpeech, context });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your context."); return; }
    setLoading(true);
    setError("");
    try {
      const result = await generate({ data: parsed.data });
      if (result.error !== null) setError(result.error);
      else { setSentences(result.sentences); setResultContext(parsed.data.context); }
    } catch { setError("We couldn't reach AI generation. Your context is still here; please try again."); }
    finally { setLoading(false); }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-gold" />Practice a word</DialogTitle>
          <DialogDescription className="break-words">{word.word} · {word.partOfSpeech}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{word.meaning}</p>
        <form onSubmit={submit} className="space-y-3">
          <Label htmlFor="practice-context">Writing context</Label>
          <Textarea id="practice-context" placeholder="A reflective journal entry about finishing my first marathon, in a warm, personal tone…" value={context} onChange={(e) => setContext(e.target.value)} maxLength={2000} disabled={loading} className="min-h-28" aria-describedby="practice-error" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{context.length} / 2,000</span>
            <Button type="submit" variant="gold" disabled={loading || !context.trim()}>{loading ? <Loader2 className="animate-spin" /> : <Sparkles />}{loading ? "Generating…" : sentences.length ? "Generate new examples" : "Generate examples"}</Button>
          </div>
          {error && <p id="practice-error" role="alert" className="text-sm text-destructive">{error}</p>}
        </form>
        <div aria-live="polite" aria-busy={loading}>
          {sentences.length > 0 && <section className="mt-2 space-y-4 border-t pt-4">
            <h3 className="font-semibold">Personalized examples</h3>
            <p className="break-words text-sm text-muted-foreground">{resultContext}</p>
            <ol className="space-y-4">
              {sentences.map((sentence, i) => <li key={`${i}-${sentence}`} className="flex items-start gap-3">
                <span className="pt-1 text-sm text-gold">{i + 1}.</span>
                <p className="min-w-0 flex-1 break-words font-serif leading-relaxed">{sentence}</p>
                <Button size="icon" variant="ghost" aria-label={`Copy example ${i + 1}`} title="Copy example" onClick={() => copy(sentence)}><Copy /></Button>
              </li>)}
            </ol>
          </section>}
        </div>
      </DialogContent>
    </Dialog>
  );
}