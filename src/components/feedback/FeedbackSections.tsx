import { useState } from "react";
import { ArrowRight, Bookmark, BookmarkCheck, BookOpen, ChevronDown, Copy, Lightbulb, Volume2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import type { SentenceImprovement, VocabularySuggestion } from "@/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function copy(text: string, msg = "Copied to clipboard") {
  navigator.clipboard.writeText(text).then(() => toast.success(msg), () => toast.error("Couldn't copy"));
}

export function SectionTitle({ icon, n, title, text }: { icon: React.ReactNode; n: number; title: string; text: string }) {
  return (
    <div className="mb-5 flex items-start gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold text-gold-foreground">{icon}</span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-gold">Step {n}</p>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-1 max-w-2xl text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

export function VocabularyCard({ v, saved, onToggleSave }: { v: VocabularySuggestion; saved?: boolean; onToggleSave?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="surface flex flex-col p-5 transition hover:shadow-lift">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-serif text-2xl font-bold">{v.word}</h3>
          <p className="text-xs font-medium uppercase tracking-wide text-gold">{v.partOfSpeech}</p>
        </div>
        <div className="flex">
          <Button size="icon" variant="ghost" aria-label="Pronounce" onClick={() => {
            if ("speechSynthesis" in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(v.word));
            else toast.info("Pronunciation isn't supported in this browser.");
          }}><Volume2 /></Button>
          {onToggleSave && (
            <Button size="icon" variant="ghost" aria-label={saved ? "Remove from saved words" : "Save word"} title={saved ? "Saved — click to remove" : "Save to My Vocabulary"}
              onClick={onToggleSave} className={cn(saved && "text-gold")}>{saved ? <BookmarkCheck /> : <Bookmark />}</Button>
          )}
          <Button size="icon" variant="ghost" aria-label="Copy word" onClick={() => copy(v.word, `"${v.word}" copied`)}><Copy /></Button>
        </div>
      </div>
      <p className="mt-3 text-sm">{v.meaning}</p>
      {v.originalWord && (
        <p className="mt-3 text-sm text-muted-foreground">Instead of <span className="rounded bg-secondary px-1.5 py-0.5 line-through">{v.originalWord}</span></p>
      )}
      <button onClick={() => setOpen((o) => !o)} className="mt-4 flex items-center gap-1 text-sm font-medium text-navy">
        {open ? "Hide example" : "See it in a sentence"} <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} />
      </button>
      {open && <p className="mt-2 border-l-2 border-gold pl-3 font-serif italic text-muted-foreground">“{v.exampleSentence}”</p>}
    </div>
  );
}

export function SentenceCard({ s, i }: { s: SentenceImprovement; i: number }) {
  return (
    <div className="surface p-5">
      <p className="mb-3 text-xs font-semibold text-muted-foreground">Suggestion {i + 1}</p>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
        <div className="rounded-lg bg-secondary p-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-subtle">Original</p>
          <p className="font-serif text-muted-foreground">{s.original}</p>
        </div>
        <ArrowRight className="mx-auto hidden h-5 w-5 self-center text-gold md:block" />
        <div className="rounded-lg border-l-4 border-gold bg-gold-soft/50 p-4">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-navy">Improved</p>
            <button aria-label="Copy improved sentence" onClick={() => copy(s.improved)} className="text-muted-foreground hover:text-navy"><Copy className="h-3.5 w-3.5" /></button>
          </div>
          <p className="font-serif text-navy">{s.improved}</p>
        </div>
      </div>
      <p className="mt-3 flex gap-2 text-sm text-muted-foreground"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gold" />{s.explanation}</p>
    </div>
  );
}

export const Icons = { Wand2, BookOpen, Lightbulb };
