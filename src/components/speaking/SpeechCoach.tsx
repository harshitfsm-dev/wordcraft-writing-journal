import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, Eye, PauseCircle, Volume2 } from "lucide-react";
import type { SpeakingSession } from "@/types";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MISTAKE_LABELS } from "@/components/speaking/labels";
import { copy, pronounce, stopPronouncing } from "@/utils/browserActions";
import { markTranscript, type TranscriptPart } from "@/utils/speech";
import { cn } from "@/lib/utils";

const say = (text: string) => { stopPronouncing(); pronounce(text); };

/** The transcript with its mistakes marked. Each one is a small exercise: think of the fix, then check it. */
export function SpeechCoach({ session }: { session: SpeakingSession }) {
  const f = session.feedback;
  const mistakes = useMemo(() => f?.mistakes ?? [], [f]);
  const parts = useMemo(() => markTranscript(session.annotatedTranscript, mistakes), [session.annotatedTranscript, mistakes]);
  const [at, setAt] = useState(0);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const current = mistakes[at];
  const shown = checked.has(at);

  const transcript = (
    <p className="font-serif text-xl leading-loose">
      {parts.map((p, i) => p.kind !== "mistake" ? <Part key={i} part={p} /> : (
        // Not a <button>: browsers lay those out as a block, which would break the line around a long phrase.
        <span key={i} role="button" tabIndex={0} aria-pressed={p.index === at} onClick={() => setAt(p.index)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAt(p.index); } }}
          className={cn("cursor-pointer rounded-sm box-decoration-clone px-0.5 underline decoration-2 underline-offset-4 transition-colors",
            checked.has(p.index) ? "decoration-navy/40" : "decoration-destructive decoration-wavy",
            p.index === at ? "bg-gold-soft" : "hover:bg-navy-soft")}>
          {p.parts.map((x, j) => <Part key={j} part={x} />)}
        </span>
      ))}
    </p>
  );

  if (!f) {
    return (
      <section>
        <h2 className="text-2xl font-bold">What you said</h2>
        <div className="surface mt-4 p-5 sm:p-8">{transcript}</div>
      </section>
    );
  }

  return (
    <section>
      <h2 className="text-2xl font-bold">Go over your answer</h2>
      <p className="mt-1 text-muted-foreground">
        {mistakes.length ? "Tap an underlined part, think of how you'd fix it, then check." : "No grammar mistakes found."}
      </p>
      <Tabs defaultValue="said" className="mt-4">
        <TabsList>
          <TabsTrigger value="said">What you said</TabsTrigger>
          <TabsTrigger value="improved">A more fluent version</TabsTrigger>
        </TabsList>

        <TabsContent value="said" className="mt-4 grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="surface p-5 sm:p-8">{transcript}</div>
          {current && (
            <div className="surface p-5 lg:sticky lg:top-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold tabular-nums">Mistake {at + 1} of {mistakes.length}</p>
                <div className="-mr-2 flex">
                  <Button size="icon" variant="ghost" aria-label="Previous mistake" disabled={at === 0} onClick={() => setAt(at - 1)}><ChevronLeft /></Button>
                  <Button size="icon" variant="ghost" aria-label="Next mistake" disabled={at === mistakes.length - 1} onClick={() => setAt(at + 1)}><ChevronRight /></Button>
                </div>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">You said</p>
              <p className={cn("font-serif text-xl leading-snug", shown && "text-muted-foreground line-through decoration-destructive/50")}>{current.original}</p>
              <div aria-live="polite">
                {shown ? (
                  <div key={at} className="animate-in fade-in slide-in-from-top-2 duration-200">
                    <p className="mt-4 text-sm text-muted-foreground">Say this instead</p>
                    <p className="font-serif text-xl leading-snug">{current.corrected}</p>
                    <p className="mt-3 text-sm"><b>{MISTAKE_LABELS[current.type]}.</b> {current.explanation}</p>
                  </div>
                ) : <p className="mt-4 text-sm">How would you say it? The hint is <b>{MISTAKE_LABELS[current.type].toLowerCase()}</b>.</p>}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {shown
                  ? <Button variant="outline" onClick={() => say(current.corrected)}><Volume2 /> Hear it</Button>
                  : <Button onClick={() => setChecked((c) => new Set(c).add(at))}><Eye /> Show correction</Button>}
                {checked.size < mistakes.length
                  ? <Button variant="ghost" onClick={() => setChecked(new Set(mistakes.keys()))}>Show all</Button>
                  : <span className="flex items-center gap-1.5 text-sm font-semibold"><Check className="h-4 w-4" /> All checked</span>}
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="improved" className="mt-4">
          <div className="surface p-5 sm:p-8">
            <div className="max-w-3xl space-y-3 font-serif text-xl leading-relaxed">
              {f.improvedVersion.split(/\n+/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => say(f.improvedVersion)}><Volume2 /> Hear it</Button>
              <Button variant="ghost" onClick={() => copy(f.improvedVersion, "Improved version copied")}><Copy /> Copy</Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </section>
  );
}

function Part({ part }: { part: TranscriptPart }) {
  if (part.kind !== "pause") return <>{part.kind === "text" ? part.text : null}</>;
  return (
    <span className="mx-0.5 inline-flex items-center gap-1 rounded-sm bg-secondary px-1.5 py-0.5 align-middle font-sans text-xs font-medium text-muted-foreground">
      <PauseCircle className="h-3 w-3" aria-hidden="true" /><span className="sr-only">Pause of </span>{part.seconds}s
    </span>
  );
}
