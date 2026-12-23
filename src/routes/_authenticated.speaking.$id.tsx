import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft, Clock, Loader2, Mic, PauseCircle, RefreshCw, Repeat, RotateCcw, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { SpeakingFeedback, SpeakingMetrics } from "@/types";
import { useSpeakingMutations, useSpeakingSession } from "@/hooks/useData";
import { ConfirmDialog, EmptyState, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import { SpeechCoach } from "@/components/speaking/SpeechCoach";
import { MISTAKE_LABELS, difficultyLabel, durationLabel } from "@/components/speaking/labels";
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
          <Button variant="outline" asChild><Link to="/speaking"><Mic /> New topic</Link></Button>
          <Button variant={f ? "gold" : "outline"} asChild><Link to="/speaking" search={{ again: id }}><RotateCcw /> Try this topic again</Link></Button>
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
        {f && <Scores f={f} />}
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

      <SpeechCoach session={s} />
      <Delivery m={s.metrics} />
      {f && <NextTime f={f} />}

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

function Scores({ f }: { f: SpeakingFeedback }) {
  const scores = [
    { label: "Fluency", value: f.scores.fluency },
    { label: "Grammar", value: f.scores.grammar },
    { label: "Vocabulary", value: f.scores.vocabulary },
    { label: "Staying on topic", value: f.scores.relevance },
  ];
  return (
    <div className="mt-8 grid items-center gap-8 md:grid-cols-2 md:gap-12">
      <div className="max-w-sm">
        <p><b className="text-7xl font-extrabold tracking-tight text-gold">{f.scores.overall.toFixed(1)}</b><span className="ml-2 text-sidebar-foreground">out of 10</span></p>
        <p className="mt-3 text-navy-foreground">{f.summary}</p>
      </div>
      <dl className="space-y-3">
        {scores.map((sc) => (
          <div key={sc.label} className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-sm">
            <dt className="text-sidebar-foreground">{sc.label}</dt>
            <dd className="flex items-center gap-3">
              {/* Ten marks, one per point. */}
              <span className="flex flex-1 gap-1" aria-hidden="true">
                {Array.from({ length: 10 }, (_, i) => <span key={i} className={cn("h-2 flex-1 rounded-full", i < Math.round(sc.value) ? "bg-navy-foreground" : "bg-sidebar-border")} />)}
              </span>
              <b className="w-5 text-right tabular-nums">{sc.value}</b>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The pace scale runs from 40 to 230 words a minute; comfortable speech is 100 to 170. */
const PACE = { min: 40, max: 230, from: 100, to: 170 };
const onScale = (wpm: number) => ((Math.min(PACE.max, Math.max(PACE.min, wpm)) - PACE.min) / (PACE.max - PACE.min)) * 100;

function Delivery({ m }: { m: SpeakingMetrics }) {
  const pace = m.wordsPerMinute < PACE.from ? "A bit slow. Aim for the shaded range." : m.wordsPerMinute > PACE.to ? "Quite fast. Aim for the shaded range." : "A comfortable pace to listen to.";
  return (
    <section>
      <h2 className="text-2xl font-bold">How you sounded</h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="surface flex flex-col justify-center p-5 sm:p-6">
          <p><b className="text-4xl font-extrabold tabular-nums">{m.wordsPerMinute}</b> <span className="text-muted-foreground">words a minute</span></p>
          <div className="relative mt-6 h-3 rounded-full bg-secondary" aria-hidden="true">
            <span className="absolute inset-y-0 rounded-sm bg-navy/20" style={{ left: `${onScale(PACE.from)}%`, right: `${100 - onScale(PACE.to)}%` }} />
            <span className="absolute -inset-y-1.5 w-1.5 -translate-x-1/2 rounded-full bg-navy" style={{ left: `${onScale(m.wordsPerMinute)}%` }} />
          </div>
          <div className="relative mt-2 h-4 text-xs tabular-nums text-muted-foreground" aria-hidden="true">
            {[PACE.from, PACE.to].map((v) => <span key={v} className="absolute -translate-x-1/2" style={{ left: `${onScale(v)}%` }}>{v}</span>)}
          </div>
          <p className="mt-2 text-sm">{pace}</p>
        </div>
        <ul className="surface divide-y px-5 sm:px-6">
          <Fact icon={<Clock />} label="Speaking time" value={`${Math.round(m.speakingSeconds)}s`} note={`${m.wordCount} words`} />
          <Fact icon={<PauseCircle />} label="Long pauses" value={String(m.pauseCount)} note={m.pauseCount ? `Longest ${m.longestPauseSeconds.toFixed(1)}s` : "None over 2 seconds"} />
          <Fact icon={<Repeat />} label="Filler sounds" value={String(m.fillerCount)}
            note={m.fillerWords.length ? m.fillerWords.slice(0, 3).map((w) => `"${w.word}" ×${w.count}`).join(", ") : "None heard"} />
        </ul>
      </div>
    </section>
  );
}

function Fact({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: string }) {
  return (
    <li className="flex items-center gap-3 py-4 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:text-navy">
      {icon}
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="block text-sm text-muted-foreground">{note}</span></span>
      <b className="text-2xl tabular-nums">{value}</b>
    </li>
  );
}

function NextTime({ f }: { f: SpeakingFeedback }) {
  return (
    <section>
      <h2 className="text-2xl font-bold">Work on this next time</h2>
      <div className="mt-4 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <ol className="space-y-4">
          {f.tips.map((t, i) => (
            <li key={i} className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-navy-foreground">{i + 1}</span>
              <p>{t}</p>
            </li>
          ))}
        </ol>
        <div>
          <h3 className="font-bold">Habits to break</h3>
          {f.repeatedPatterns.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No mistake came up more than once.</p>
          ) : (
            <ul className="mt-2 divide-y border-y">
              {f.repeatedPatterns.map((p, i) => (
                <li key={i} className="py-3">
                  <p className="flex justify-between gap-3 text-sm font-semibold"><span>{MISTAKE_LABELS[p.mistakeType]}</span><span>{p.occurrences} times</span></p>
                  <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
