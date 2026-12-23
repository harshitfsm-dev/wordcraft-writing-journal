import { useState } from "react";
import { ArrowRight, Bookmark, BookmarkCheck, BookOpen, ChevronDown, Copy, Lightbulb, Volume2, Wand2 } from "lucide-react";
import { copy, pronounce } from "@/utils/browserActions";
import type { SentenceImprovement, VocabularySuggestion } from "@/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SectionTitle({ icon, n, title, text }: { icon: React.ReactNode; n: number; title: string; text: string }) {
  return (
    <div className="mb-5 flex items-start gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-navy">{icon}</span>
      <div>
        <p className="text-xs font-medium text-muted-foreground">Step {n}</p>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-1 max-w-2xl text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

export function VocabularyCard({ v, saved, onToggleSave }: { v: VocabularySuggestion; saved?: boolean; onToggleSave?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="surface flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-2xl font-bold">{v.word}</h3>
          {v.partOfSpeech && <p className="text-xs font-medium text-muted-foreground">{v.partOfSpeech}</p>}
        </div>
        <div className="flex">
          <Button size="icon" variant="ghost" aria-label="Pronounce" onClick={() => pronounce(v.word)}><Volume2 /></Button>
          {onToggleSave && (
            <Button size="icon" variant="ghost" aria-label={saved ? "Remove from saved words" : "Save word"} title={saved ? "Saved — click to remove" : "Save to My Vocabulary"}
              onClick={onToggleSave} className={cn(saved && "text-navy")}>{saved ? <BookmarkCheck className="fill-navy-soft" /> : <Bookmark />}</Button>
          )}
          <Button size="icon" variant="ghost" aria-label="Copy word" onClick={() => copy(v.word, `"${v.word}" copied`)}><Copy /></Button>
        </div>
      </div>
      {v.meaning && <p className="mt-3 text-sm">{v.meaning}</p>}
      {v.originalWord && (
        <p className="mt-3 text-sm text-muted-foreground">Instead of <span className="rounded bg-secondary px-1.5 py-0.5 line-through">{v.originalWord}</span></p>
      )}
      {v.exampleSentence && (
        <button onClick={() => setOpen((o) => !o)} className="mt-4 flex items-center gap-1 rounded-sm text-sm font-semibold text-navy">
          {open ? "Hide example" : "See it in a sentence"} <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} />
        </button>
      )}
      {open && v.exampleSentence && <p className="mt-2 rounded-lg bg-secondary px-3.5 py-2.5 font-serif text-lg italic leading-snug">“{v.exampleSentence}”</p>}
    </div>
  );
}

export function SentenceCard({ s, i }: { s: SentenceImprovement; i: number }) {
  return (
    <div className="surface p-5 sm:p-6">
      <p className="mb-3 text-xs font-semibold text-muted-foreground">Suggestion {i + 1}</p>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
        <div className="rounded-lg bg-secondary p-4">
          <p className="mb-1 text-xs font-medium text-muted-foreground">Original</p>
          <p className="font-serif text-lg leading-snug text-muted-foreground">{s.original}</p>
        </div>
        <ArrowRight className="mx-auto hidden h-5 w-5 self-center text-navy md:block" />
        <div className="rounded-lg bg-navy-soft p-4">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Improved</p>
            <button aria-label="Copy improved sentence" onClick={() => copy(s.improved)} className="-m-1.5 rounded-sm p-1.5 text-muted-foreground hover:text-foreground"><Copy className="h-4 w-4" /></button>
          </div>
          <p className="font-serif text-lg leading-snug">{s.improved}</p>
        </div>
      </div>
      {s.explanation && <p className="mt-3 flex gap-2 text-sm text-muted-foreground"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-navy" />{s.explanation}</p>}
    </div>
  );
}

export const Icons = { Wand2, BookOpen, Lightbulb };
