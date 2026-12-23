import { createFileRoute, Link, useBlocker, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { ChevronLeft, ChevronRight, History, Loader2, Mic, MicOff, PenLine, Plus, RotateCcw, Sparkles, Square, Upload, Volume2 } from "lucide-react";
import { toast } from "sonner";
import type { SpeakingDifficulty, SpeakingDuration, SpeakingTopic } from "@/types";
import { useCategories, useSpeakingMutations, useSpeakingSession, useSpeakingSessions } from "@/hooks/useData";
import { recorderSupport, useRecorder } from "@/hooks/useRecorder";
import { speakingService } from "@/services/speakingService";
import { ApiRequestError } from "@/services/apiClient";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { DIFFICULTIES, DURATIONS, clock, durationLabel } from "@/components/speaking/labels";
import { Playback } from "@/components/speaking/Playback";
import { TalkingPoints } from "@/components/speaking/TalkingPoints";
import { VoiceRibbon } from "@/components/speaking/VoiceRibbon";
import { pronounce, stopPronouncing } from "@/utils/browserActions";
import { SILENCE, addLevel, emptyBars } from "@/utils/speech";
import { formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/speaking/")({
  /** `again`: the id of a past session whose topic to practise again. */
  validateSearch: z.object({ again: z.coerce.string().optional() }),
  head: () => pageMeta("Speaking practice", "Get a topic, speak for one to five minutes, and get feedback on your spoken English."),
  component: SpeakingPracticePage,
});

type Stage =
  | { kind: "setup" }
  | { kind: "countdown"; n: number }
  | { kind: "recording"; startedAt: number }
  /** Recorded and not sent yet, so the speaker can listen back or try again. */
  | { kind: "review"; audio: Blob }
  | { kind: "uploading" }
  /** canRetryUpload: the recording is still in memory and can be sent again. */
  | { kind: "failed"; title: string; message: string; canRetryUpload: boolean };

const ANY = "any";
const BARS = 80;
/** The feedback counts silences of 2 seconds or more as long pauses, so help arrives at the same moment. */
const QUIET_MS = 2000;
/** With no sound at all for this long, the microphone is probably the problem. */
const UNHEARD_MS = 5000;

function SpeakingPracticePage() {
  const navigate = useNavigate();
  const { again } = Route.useSearch();
  const cats = useCategories("SPEAKING");
  const past = useSpeakingSession(again ?? "");
  const { submit } = useSpeakingMutations();
  const recorder = useRecorder();
  const support = useRef(recorderSupport()).current;

  const [categoryId, setCategoryId] = useState<string>(ANY);
  const [difficulty, setDifficulty] = useState<SpeakingDifficulty>("MEDIUM");
  const [duration, setDuration] = useState<SpeakingDuration>(120);
  // Every topic offered on this visit, so the speaker can go back to an earlier one.
  const [topics, setTopics] = useState<SpeakingTopic[]>([]);
  const [topicAt, setTopicAt] = useState(0);
  const [custom, setCustom] = useState(false);
  const [customText, setCustomText] = useState("");
  const [ownPoints, setOwnPoints] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [last, setLast] = useState<{ topic: string; score: number | undefined }>();

  const [stage, setStage] = useState<Stage>({ kind: "setup" });
  const [bars, setBars] = useState(() => emptyBars(BARS));
  const [elapsed, setElapsed] = useState(0);
  const [played, setPlayed] = useState<number>();
  const [covered, setCovered] = useState<Set<string>>(new Set());
  const [quiet, setQuiet] = useState<"pause" | "unheard" | null>(null);
  const recording = useRef<Blob | null>(null);
  // The timer and the button can both end the recording; only the first one counts.
  const finishing = useRef(false);

  const locked = stage.kind !== "setup";
  // Read by the leave guard, which can run before a state change has rendered.
  const guardActive = useRef(false);
  guardActive.current = locked && stage.kind !== "failed";
  const chosenTopic: SpeakingTopic | null = custom
    ? (customText.trim() ? { topic: customText.trim(), hints: [] } : null)
    : topics[topicAt] ?? null;
  const points = [...(chosenTopic?.hints ?? []), ...ownPoints];
  const nextPoint = points.find((p) => !covered.has(p)) ?? null;

  // Leaving before the recording is sent throws it away, so ask first.
  useBlocker({
    shouldBlockFn: () => guardActive.current && !window.confirm("Leave speaking practice? You'll lose this recording."),
    enableBeforeUnload: () => guardActive.current,
  });

  // A selected category may have been deleted elsewhere.
  useEffect(() => {
    if (categoryId !== ANY && cats.data && !cats.data.some((c) => c.id === categoryId)) setCategoryId(ANY);
  }, [cats.data, categoryId]);

  // Practising a past topic again: bring back its settings, then drop the id from the address so
  // the same session can be picked again later.
  useEffect(() => {
    const p = past.data;
    if (!p || p.id !== again || locked) return;
    setTopics([{ topic: p.topic, hints: p.hints }]);
    setTopicAt(0);
    setCustom(false);
    setOwnPoints([]);
    setDifficulty(p.difficulty);
    setDuration(DURATIONS.find((d) => d.value === p.durationSeconds)?.value ?? 120);
    setCategoryId(p.category?.id ?? ANY);
    setLast({ topic: p.topic, score: p.feedback?.scores.overall });
    void navigate({ to: "/speaking", search: {}, replace: true });
  }, [past.data, again, locked, navigate]);
  const lastScore = chosenTopic?.topic === last?.topic ? last?.score : undefined;

  useEffect(() => {
    if (stage.kind !== "countdown") return;
    const t = setTimeout(() => (stage.n > 1 ? setStage({ kind: "countdown", n: stage.n - 1 }) : record()), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // One clock for the whole recording: the timer, the voice timeline and the nudges.
  useEffect(() => {
    if (stage.kind !== "recording") return;
    let last = 0, heard = false, lastSound = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      const seconds = (now - stage.startedAt) / 1000, at = seconds / duration, from = last;
      const level = recorder.readLevel();
      last = at;
      if (level > SILENCE) { heard = true; lastSound = now; }
      setBars((b) => addLevel(b, at, level, from));
      setElapsed(Math.min(duration, seconds));
      setQuiet(!heard ? (now - lastSound >= UNHEARD_MS ? "unheard" : null) : now - lastSound >= QUIET_MS ? "pause" : null);
    }, 100);
    return () => clearInterval(t);
  }, [stage, duration, recorder]);

  useEffect(() => {
    if (stage.kind === "recording" && elapsed >= duration) void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.kind, elapsed, duration]);

  function showTopic(index: number) {
    setTopicAt(index);
    setOwnPoints([]);
  }

  async function generate() {
    setGenerating(true);
    try {
      const t = await speakingService.generateTopic({ difficulty, categoryId: categoryId === ANY ? null : categoryId, avoidTopics: topics.map((x) => x.topic) });
      setTopics((all) => [...all, t]);
      showTopic(topics.length);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  async function begin() {
    setMicError(null);
    stopPronouncing();
    try {
      await recorder.requestMic();
    } catch (err) {
      const name = (err as DOMException).name;
      setStage({ kind: "setup" });
      setMicError(name === "NotAllowedError" || name === "SecurityError"
        ? "Microphone access was blocked. Allow the microphone for this site in your browser's address bar, then press Start again."
        : name === "NotFoundError"
          ? "No microphone was found. Connect one and press Start again."
          : "The microphone could not be started. Check that no other app is using it, then try again.");
      return;
    }
    recording.current = null;
    setBars(emptyBars(BARS));
    setElapsed(0);
    setPlayed(undefined);
    setCovered(new Set());
    setQuiet(null);
    setStage({ kind: "countdown", n: 3 });
    window.scrollTo({ top: 0 });
  }

  function record() {
    try {
      recorder.start();
    } catch {
      setStage({ kind: "failed", title: "Recording didn't start", message: "The microphone stopped before recording could start. Please try again.", canRetryUpload: false });
      return;
    }
    setStage({ kind: "recording", startedAt: Date.now() });
  }

  async function finish() {
    if (stage.kind !== "recording" || finishing.current) return;
    finishing.current = true;
    const audio = await recorder.stop();
    finishing.current = false;
    recording.current = audio;
    setQuiet(null);
    setStage({ kind: "review", audio });
  }

  async function upload() {
    const audio = recording.current;
    if (!audio || !chosenTopic) return;
    setPlayed(undefined);
    setStage({ kind: "uploading" });
    try {
      const session = await submit.mutateAsync({
        audio, topic: chosenTopic.topic, hints: chosenTopic.hints, difficulty, durationSeconds: duration,
        categoryId: categoryId === ANY ? null : categoryId,
      });
      recording.current = null;
      guardActive.current = false;
      setStage({ kind: "setup" });
      if (session.analysisStatus !== "COMPLETED") toast.warning("Your speech was saved, but the feedback could not be generated. You can retry it.");
      await navigate({ to: "/speaking/$id", params: { id: session.id } });
    } catch (err) {
      const notEnough = err instanceof ApiRequestError && err.status === 422;
      if (notEnough) recording.current = null;
      setStage({
        kind: "failed", title: notEnough ? "Not enough speech" : "Something went wrong",
        message: (err as Error).message, canRetryUpload: !notEnough,
      });
    }
  }

  function reset() {
    recorder.cancel();
    recording.current = null;
    setBars(emptyBars(BARS));
    setElapsed(0);
    setPlayed(undefined);
    setQuiet(null);
    setStage({ kind: "setup" });
  }

  const live = stage.kind === "recording";
  const remaining = duration - elapsed;
  // The same button carries the session from start to finish, so keyboard focus never gets lost.
  const main = {
    setup: { label: "Start speaking", icon: <Mic />, onClick: () => void begin() },
    countdown: { label: "Start now", icon: <span className="text-4xl font-extrabold tabular-nums">{stage.kind === "countdown" && stage.n}</span>, onClick: record },
    recording: { label: "Finish", icon: <Square className="fill-current" />, onClick: () => void finish() },
    review: { label: "Get feedback", icon: <Upload />, onClick: () => void upload() },
    uploading: { label: "Working on your feedback", icon: <Loader2 className="animate-spin" />, onClick: () => undefined },
    failed: stage.kind === "failed" && stage.canRetryUpload
      ? { label: "Try again", icon: <Upload />, onClick: () => void upload() }
      : { label: "Record again", icon: <RotateCcw />, onClick: () => void begin() },
  }[stage.kind];

  return (
    <div className="mx-auto max-w-5xl">
      {/* On a phone the session needs the whole screen. */}
      <div className={cn(locked && "max-sm:hidden")}><PageHeader
        title="Speaking practice"
        subtitle="Pick a topic, talk about it out loud, and see what to fix."
        actions={<Button variant="outline" asChild><Link to="/speaking/history"><History /> My sessions</Link></Button>}
      /></div>

      <div className="surface overflow-hidden">
        <div className="on-navy flex flex-col gap-6 p-5 sm:p-8">
          {!locked && (
            <div role="group" aria-label="Category" className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
              <Chip on={categoryId === ANY} onClick={() => setCategoryId(ANY)}>Anything</Chip>
              {(cats.data ?? []).map((c) => (
                <Chip key={c.id} on={categoryId === c.id} onClick={() => setCategoryId(c.id)}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />{c.name}
                </Chip>
              ))}
              <Link to="/categories" search={{ tab: "speaking" }} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-sidebar-foreground hover:text-navy-foreground">
                <Plus className="h-4 w-4" /> Add category
              </Link>
            </div>
          )}

          <div className="flex flex-1 flex-col justify-center gap-5">
            {custom && !locked ? (
              <textarea value={customText} maxLength={300} autoFocus rows={2} aria-label="Your topic" placeholder="Type what you want to talk about"
                onChange={(e) => setCustomText(e.target.value.replace(/\n/g, " "))}
                className="w-full max-w-3xl resize-none border-b-2 border-sidebar-foreground/50 bg-transparent text-2xl font-extrabold tracking-tight text-navy-foreground outline-none [field-sizing:content] placeholder:text-sidebar-foreground/70 focus:border-gold sm:text-4xl" />
            ) : (
              <h2 key={chosenTopic?.topic} aria-live="polite" className={cn("max-w-3xl text-2xl font-extrabold tracking-tight !text-navy-foreground transition-opacity sm:text-4xl", chosenTopic && "animate-in fade-in slide-in-from-right-4 duration-300", generating && "opacity-40")}>
                {chosenTopic?.topic ?? "What will you talk about?"}
              </h2>
            )}

            {chosenTopic && !locked && lastScore !== undefined && (
              <p className="text-sm text-sidebar-foreground">You scored {lastScore.toFixed(1)} out of 10 on this one last time.</p>
            )}

            {chosenTopic && (stage.kind === "setup" || points.length > 0) && (
              <TalkingPoints hints={chosenTopic.hints} own={ownPoints} onOwnChange={setOwnPoints} live={locked} done={covered}
                nudge={live && quiet === "pause" ? nextPoint : null}
                onToggle={(p) => setCovered((c) => { const n = new Set(c); if (!n.delete(p)) n.add(p); return n; })} />
            )}

            {!locked && (
              <div className="flex flex-wrap items-center gap-2">
                {!custom && (
                  <Button variant={chosenTopic ? "default" : "gold"} className={cn(chosenTopic && "bg-navy-2 hover:bg-sidebar-border")} onClick={() => void generate()} disabled={generating}>
                    {generating ? <Loader2 className="animate-spin" /> : <Sparkles />} {chosenTopic ? "New topic" : "Give me a topic"}
                  </Button>
                )}
                <Button className="bg-transparent text-sidebar-foreground hover:bg-navy-2 hover:text-navy-foreground" onClick={() => { setCustom((c) => !c); setOwnPoints([]); }}>
                  <PenLine /> {custom ? "Use a suggested topic" : "Write my own"}
                </Button>
                {!custom && chosenTopic && (
                  <Button className="bg-transparent text-sidebar-foreground hover:bg-navy-2 hover:text-navy-foreground" onClick={() => { stopPronouncing(); pronounce(chosenTopic.topic); }}>
                    <Volume2 /> Hear it
                  </Button>
                )}
                {!custom && topics.length > 1 && (
                  <span className="flex items-center gap-1 text-sm text-sidebar-foreground sm:ml-auto">
                    <Button size="icon" aria-label="Previous topic" disabled={topicAt === 0} className="bg-transparent hover:bg-navy-2" onClick={() => showTopic(topicAt - 1)}><ChevronLeft /></Button>
                    <span className="tabular-nums">{topicAt + 1} of {topics.length}</span>
                    <Button size="icon" aria-label="Next topic" disabled={topicAt === topics.length - 1} className="bg-transparent hover:bg-navy-2" onClick={() => showTopic(topicAt + 1)}><ChevronRight /></Button>
                  </span>
                )}
              </div>
            )}
          </div>

          <div>
            <div className={cn("flex items-end justify-between gap-4", locked && "mb-2 min-h-12")}>
              <p role="status" className="max-w-md text-sm font-medium text-navy-foreground">
                {quiet === "unheard" ? "We can't hear you. Check that the right microphone is on."
                  : live && quiet === "pause" ? (nextPoint ? <>Try this next: <b className="text-gold">{nextPoint}</b></> : "Give an example, or sum up your main point.")
                    : stage.kind === "failed" ? <><b>{stage.title}.</b> {stage.message}</> : null}
              </p>
              {locked && (
                <p className={cn("text-5xl font-extrabold leading-none tracking-tight sm:text-6xl", live && remaining <= 10 && "text-gold")}>
                  <span className="sr-only">{live ? "Time left" : "Recorded"} </span><BigClock seconds={live || stage.kind === "countdown" ? remaining : elapsed} />
                </p>
              )}
            </div>
            <VoiceRibbon idle={!locked} bars={bars} progress={elapsed / duration} live={live} played={played === undefined ? undefined : played / duration} />
            <div className="flex justify-between text-xs tabular-nums text-sidebar-foreground"><span>0:00</span><span>{clock(duration)}</span></div>
          </div>
        </div>

        <div className="grid items-center gap-6 p-5 sm:grid-cols-[1fr_auto_1fr] sm:p-6">
          <div className="order-2 flex flex-wrap justify-center gap-4 sm:order-none sm:flex-col sm:items-start">
            {!locked ? (
              <>
                <Choice label="Difficulty" value={difficulty} onChange={setDifficulty} options={DIFFICULTIES.map((d) => ({ value: d.value, label: d.label, title: d.hint }))} />
                <Choice label="Time" value={duration} onChange={setDuration} options={DURATIONS} />
              </>
            ) : stage.kind === "review" ? (
              <Playback audio={stage.audio} onTime={setPlayed} />
            ) : null}
          </div>

          {support !== "supported" ? (
            <p className="flex max-w-xs items-start gap-2 text-sm text-destructive">
              <MicOff className="mt-0.5 h-4 w-4 shrink-0" />
              {support === "insecure"
                ? "The microphone only works on a secure (https) page. Open Inkwell over https to practise speaking."
                : "This browser can't record audio. Use a recent version of Chrome, Edge, Firefox or Safari."}
            </p>
          ) : (
            <button type="button" onClick={main.onClick} disabled={!chosenTopic || generating} aria-disabled={stage.kind === "uploading"}
              className="group flex flex-col items-center gap-2 rounded-xl px-3 py-1 text-sm font-bold disabled:text-muted-foreground">
              <span className={cn("flex h-20 w-20 items-center justify-center rounded-full transition-[background-color,transform] group-active:scale-95 [&_svg]:h-8 [&_svg]:w-8",
                live || stage.kind === "countdown" || stage.kind === "uploading" ? "bg-navy text-navy-foreground group-hover:bg-navy-2"
                  : "bg-gold text-gold-foreground group-hover:bg-gold-strong group-disabled:bg-secondary group-disabled:text-muted-foreground")}>
                {main.icon}
              </span>
              {main.label}
            </button>
          )}

          {/* On a phone the microphone problem goes above the button, where it can't be missed. */}
          <div className={cn("flex flex-col items-center gap-2 text-center text-sm text-muted-foreground sm:order-none sm:items-end sm:text-right", micError ? "order-first" : "order-3")}>
            {stage.kind === "setup" && (micError
              ? <p role="alert" className="flex max-w-xs items-start gap-2 text-left text-destructive"><MicOff className="mt-0.5 h-4 w-4 shrink-0" />{micError}</p>
              : <p className="max-w-60">{chosenTopic ? "Your recording is only used to make a transcript. It isn't stored." : "Choose a topic to start."}</p>)}
            {(stage.kind === "countdown" || live) && <Button variant="ghost" onClick={reset}><RotateCcw /> Start over</Button>}
            {stage.kind === "review" && <Button variant="outline" onClick={() => void begin()}><RotateCcw /> Record again</Button>}
            {stage.kind === "uploading" && <p className="max-w-60">This can take up to a minute. Keep this page open.</p>}
            {stage.kind === "failed" && <Button variant="outline" onClick={reset}>Change the topic</Button>}
          </div>
        </div>
      </div>

      {!locked && <RecentSessions />}
    </div>
  );
}

/** Fixed-width digits so the clock doesn't jiggle, but not the colon, which would get a full digit's space. */
function BigClock({ seconds }: { seconds: number }) {
  const [m, s] = clock(seconds).split(":");
  return <><span className="tabular-nums">{m}</span>:<span className="tabular-nums">{s}</span></>;
}

function RecentSessions() {
  const sessions = useSpeakingSessions();
  const recent = (sessions.data?.content ?? []).slice(0, 3);
  if (!recent.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold">Pick up where you left off</h2>
      <ul className="mt-3 divide-y border-y">
        {recent.map((s) => (
          <li key={s.id} className="flex items-center gap-4 py-3">
            <Link to="/speaking/$id" params={{ id: s.id }} className="min-w-0 flex-1 rounded-sm">
              <span className="block truncate font-semibold hover:underline">{s.topic}</span>
              <span className="text-sm text-muted-foreground">{formatDate(s.createdAt)}, {durationLabel(s.durationSeconds)}</span>
            </Link>
            {s.overallScore !== null && <span className="text-xl font-bold tabular-nums">{s.overallScore.toFixed(1)}<span className="sr-only"> out of 10</span></span>}
            <Button size="sm" variant="outline" asChild>
              <Link to="/speaking" search={{ again: s.id }} aria-label={`Practise "${s.topic}" again`} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><RotateCcw /> Again</Link>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={cn("inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors",
        on ? "bg-card text-navy" : "bg-navy-2 text-sidebar-foreground hover:text-navy-foreground")}>
      {children}
    </button>
  );
}

function Choice<T extends string | number>({ label, value, onChange, options }: {
  label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; title?: string }[];
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-10 w-fit rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} title={o.title} onClick={() => onChange(o.value)}
          className={cn("rounded-sm px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground",
            value === o.value && "bg-card text-foreground shadow-soft")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
