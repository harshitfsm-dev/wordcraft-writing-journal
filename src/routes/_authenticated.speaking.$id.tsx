import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft, ArrowRight, Clock, Copy, Gauge, Lightbulb, Loader2, MessageSquareQuote, Mic, PauseCircle, Repeat,
  RefreshCw, SpellCheck, Trash2, Wand2, Waves,
} from "lucide-react";
import { toast } from "sonner";
import type { SpeakingFeedback, SpeakingSession } from "@/types";
import { useSpeakingMutations, useSpeakingSession } from "@/hooks/useData";
import { ConfirmDialog, EmptyState, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/feedback/FeedbackSections";
import { MISTAKE_LABELS, difficultyLabel, durationLabel } from "@/components/speaking/labels";
import { copy } from "@/utils/browserActions";
import { formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/speaking/$id")({
  head: () => pageMeta("Speaking feedback", "Your fluency, grammar mistakes and how to improve."),
  component: SpeakingFeedbackPage,
});

function SpeakingFeedbackPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const session = useSpeakingSession(id);
  const { reanalyze, remove } = useSpeakingMutations();
  const [deleting, setDeleting] = useState(false);

  if (session.isLoading) return <Spinner label="Loading feedback…" />;
  if (!session.data)
    return <EmptyState icon={<Mic />} title="Session not found" text="It may have been deleted."
      action={<Button variant="gold" asChild><Link to="/speaking/history">Back to my sessions</Link></Button>} />;

  const s = session.data;
  const f = s.feedback;

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" asChild><Link to="/speaking/history"><ArrowLeft /> My sessions</Link></Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setDeleting(true)}><Trash2 /> Delete</Button>
          <Button variant={f ? "gold" : "outline"} asChild><Link to="/speaking"><Mic /> Practise again</Link></Button>
        </div>
      </div>

      <header className="on-navy rounded-3xl px-6 py-10 sm:px-12">
        <p className="text-sm font-medium text-sidebar-foreground">Speaking feedback · {formatDate(s.createdAt)}</p>
        <h1 className="mt-3 max-w-3xl text-3xl font-extrabold tracking-tight !text-navy-foreground sm:text-4xl">{s.topic}</h1>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-sidebar-foreground">
          {s.category && <span>{s.category.name}</span>}
          <span>{difficultyLabel(s.difficulty)}</span>
          <span>{durationLabel(s.durationSeconds)} timer</span>
        </p>
        {f && (
          <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4 text-sidebar-foreground">
            <span><b className="text-6xl font-extrabold tracking-tight text-gold">{f.scores.overall.toFixed(1)}</b><span className="ml-1 text-sm">/ 10 overall</span></span>
            <span><b className="text-2xl text-navy-foreground">{f.mistakes.length}</b> grammar {f.mistakes.length === 1 ? "mistake" : "mistakes"}</span>
            <span><b className="text-2xl text-navy-foreground">{f.repeatedPatterns.length}</b> repeated {f.repeatedPatterns.length === 1 ? "pattern" : "patterns"}</span>
          </div>
        )}
      </header>

      {!f && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gold-soft p-4 text-sm font-medium text-gold-foreground">
          <span>Your speech was saved, but the feedback {s.analysisStatus === "FAILED" ? "could not be generated" : "isn't ready yet"}. Your transcript is below.</span>
          <Button size="sm" variant="gold" disabled={reanalyze.isPending}
            onClick={async () => {
              try { await reanalyze.mutateAsync(id); toast.success("Your feedback is ready"); }
              catch (err) { toast.error((err as Error).message); }
            }}>
            {reanalyze.isPending ? <Loader2 className="animate-spin" /> : <RefreshCw />} {reanalyze.isPending ? "Analyzing…" : "Retry analysis"}
          </Button>
        </div>
      )}

      <Fluency s={s} />
      {f && <FeedbackSectionsFor f={f} />}

      <section>
        <SectionTitle n={f ? 6 : 2} icon={<MessageSquareQuote className="h-5 w-5" />} title="What you said"
          text="The transcript of your recording. Highlighted marks show where you paused for 2 seconds or more." />
        <div className="surface px-6 py-6 sm:px-10">
          <p className="font-serif text-xl leading-relaxed"><AnnotatedTranscript text={s.annotatedTranscript} /></p>
        </div>
      </section>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this session?"
        description="The transcript and feedback will be deleted. This can't be undone."
        confirmLabel="Delete session"
        onConfirm={async () => {
          await remove.mutateAsync(id);
          toast.success("Session deleted");
          await navigate({ to: "/speaking/history" });
        }}
      />
    </div>
  );
}

function Fluency({ s }: { s: SpeakingSession }) {
  const m = s.metrics;
  const pace = m.wordsPerMinute < 100 ? "A bit slow" : m.wordsPerMinute > 170 ? "Quite fast" : "Natural pace";
  return (
    <section>
      <SectionTitle n={1} icon={<Waves className="h-5 w-5" />} title="Fluency at a glance"
        text="Measured from your recording: how fast you spoke, how often you stopped, and the filler sounds you used." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<Gauge />} label="Words per minute" value={String(m.wordsPerMinute)} note={pace} />
        <Stat icon={<Clock />} label="Speaking time" value={`${Math.round(m.speakingSeconds)}s`} note={`${m.wordCount} words`} />
        <Stat icon={<PauseCircle />} label="Long pauses (2s+)" value={String(m.pauseCount)}
          note={m.pauseCount ? `Longest ${m.longestPauseSeconds.toFixed(1)}s` : "No long pauses"} />
        <Stat icon={<Repeat />} label="Filler sounds" value={String(m.fillerCount)}
          note={m.fillerWords.length ? m.fillerWords.slice(0, 3).map((w) => `"${w.word}" ×${w.count}`).join(", ") : "None detected"} />
      </div>
    </section>
  );
}

function Stat({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: string }) {
  return (
    <div className="surface p-5">
      <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-navy">{icon}{label}</p>
      <p className="mt-2 text-3xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function FeedbackSectionsFor({ f }: { f: SpeakingFeedback }) {
  const scores = [
    { label: "Fluency", value: f.scores.fluency },
    { label: "Grammar", value: f.scores.grammar },
    { label: "Vocabulary", value: f.scores.vocabulary },
    { label: "Staying on topic", value: f.scores.relevance },
  ];
  return (
    <>
      <section>
        <SectionTitle n={2} icon={<Gauge className="h-5 w-5" />} title="How you did" text={f.summary} />
        <div className="surface grid gap-5 p-6 sm:grid-cols-2">
          {scores.map((sc) => (
            <div key={sc.label}>
              <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{sc.label}</span><span className="text-muted-foreground">{sc.value} / 10</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-secondary">
                <div className={cn("h-full rounded-full", sc.value >= 7 ? "bg-navy" : sc.value >= 4 ? "bg-navy/60" : "bg-destructive")} style={{ width: `${sc.value * 10}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle n={3} icon={<Repeat className="h-5 w-5" />} title="Repeated mistakes"
          text="Habits that came up more than once. Fixing these gives you the biggest improvement." />
        {f.repeatedPatterns.length === 0 ? (
          <p className="surface p-5 text-sm text-muted-foreground">Nothing repeated in this session. Nice work.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {f.repeatedPatterns.map((p, i) => (
              <div key={i} className="surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold">{MISTAKE_LABELS[p.mistakeType]}</p>
                  <span className="rounded-full bg-navy-soft px-2.5 py-1 text-xs font-semibold text-navy">×{p.occurrences}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle n={4} icon={<SpellCheck className="h-5 w-5" />} title="Grammar mistakes"
          text="What you said, the corrected version, and the rule behind it, in the order you said them." />
        {f.mistakes.length === 0 ? (
          <p className="surface p-5 text-sm text-muted-foreground">No grammar mistakes found.</p>
        ) : (
          <div className="space-y-3">
            {f.mistakes.map((m, i) => (
              <div key={i} className="surface p-5">
                <p className="mb-3 text-xs font-semibold text-muted-foreground">{MISTAKE_LABELS[m.type]}</p>
                <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
                  <div className="rounded-lg bg-secondary p-3"><p className="font-serif text-lg leading-snug text-muted-foreground line-through decoration-destructive/50">{m.original}</p></div>
                  <ArrowRight className="mx-auto hidden h-5 w-5 self-center text-navy md:block" />
                  <div className="rounded-lg bg-navy-soft p-3"><p className="font-serif text-lg leading-snug">{m.corrected}</p></div>
                </div>
                <p className="mt-3 flex gap-2 text-sm text-muted-foreground"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-navy" />{m.explanation}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle n={5} icon={<Wand2 className="h-5 w-5" />} title="How to improve"
          text="Specific things to try next time, most important first." />
        <ol className="space-y-3">
          {f.tips.map((t, i) => (
            <li key={i} className="surface flex gap-4 p-5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-navy-foreground">{i + 1}</span>
              <p>{t}</p>
            </li>
          ))}
        </ol>
        <div className="surface mt-6 overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-3">
            <p className="text-sm font-semibold">A more fluent version of your answer</p>
            <Button size="sm" variant="ghost" onClick={() => copy(f.improvedVersion, "Improved version copied")}><Copy /> Copy</Button>
          </div>
          <div className="space-y-3 px-6 py-6 font-serif text-xl leading-relaxed sm:px-10">
            {f.improvedVersion.split(/\n+/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}
          </div>
        </div>
      </section>
    </>
  );
}

/** Renders "[pause 3.1s]" markers as small highlighted chips. */
function AnnotatedTranscript({ text }: { text: string }) {
  const parts = text.split(/(\[pause \d+(?:\.\d+)?s\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = part.match(/^\[pause (\d+(?:\.\d+)?)s\]$/);
        return m ? (
          <span key={i} className="mx-0.5 inline-flex items-center gap-1 rounded-md bg-gold-soft px-1.5 py-0.5 align-middle font-sans text-xs font-medium text-gold-foreground">
            <PauseCircle className="h-3 w-3" /> {m[1]}s
          </span>
        ) : <span key={i}>{part}</span>;
      })}
    </>
  );
}
