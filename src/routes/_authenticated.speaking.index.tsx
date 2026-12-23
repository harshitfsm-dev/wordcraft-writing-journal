import { createFileRoute, Link, useBlocker, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { History, Lightbulb, Loader2, Mic, MicOff, PenLine, Plus, RotateCcw, Sparkles, Square, Upload } from "lucide-react";
import { toast } from "sonner";
import type { SpeakingDifficulty, SpeakingDuration, SpeakingTopic } from "@/types";
import { useCategories, useSpeakingMutations } from "@/hooks/useData";
import { recorderSupport, useRecorder } from "@/hooks/useRecorder";
import { speakingService } from "@/services/speakingService";
import { ApiRequestError } from "@/services/apiClient";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DIFFICULTIES, DURATIONS, clock } from "@/components/speaking/labels";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/speaking/")({
  head: () => pageMeta("Speaking practice", "Get a topic, speak for one to five minutes, and get feedback on your spoken English."),
  component: SpeakingPracticePage,
});

type Stage =
  | { kind: "setup" }
  | { kind: "countdown"; n: number }
  | { kind: "recording"; startedAt: number }
  | { kind: "uploading"; since: number }
  /** canRetryUpload: the recording is still in memory and can be sent again. */
  | { kind: "failed"; title: string; message: string; canRetryUpload: boolean };

const ANY = "any";

function SpeakingPracticePage() {
  const navigate = useNavigate();
  const cats = useCategories("SPEAKING");
  const { submit } = useSpeakingMutations();
  const recorder = useRecorder();
  // The recorder object changes with every mic-level update; its functions do not.
  const startRecording = recorder.start;
  const support = useRef(recorderSupport()).current;

  const [categoryId, setCategoryId] = useState<string>(ANY);
  const [difficulty, setDifficulty] = useState<SpeakingDifficulty>("MEDIUM");
  const [duration, setDuration] = useState<SpeakingDuration>(120);
  const [topic, setTopic] = useState<SpeakingTopic | null>(null);
  const [custom, setCustom] = useState(false);
  const [customText, setCustomText] = useState("");
  const [generating, setGenerating] = useState(false);
  const [offered, setOffered] = useState<string[]>([]);
  const [micError, setMicError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>({ kind: "setup" });
  const [now, setNow] = useState(Date.now());
  const recording = useRef<Blob | null>(null);
  // The timer and the button can both end the recording; only the first one counts.
  const finishing = useRef(false);

  const busy = stage.kind === "countdown" || stage.kind === "recording" || stage.kind === "uploading";
  // Read by the leave guard, which can run before a state change has rendered.
  const guardActive = useRef(false);
  guardActive.current = busy;
  const chosenTopic: SpeakingTopic | null = custom
    ? (customText.trim() ? { topic: customText.trim(), hints: [] } : null)
    : topic;

  // Leaving mid-recording throws the recording away, so ask first.
  useBlocker({
    shouldBlockFn: () => guardActive.current && !window.confirm("Leave speaking practice? You'll lose this recording."),
    enableBeforeUnload: () => guardActive.current,
  });

  // A selected category may have been deleted elsewhere.
  useEffect(() => {
    if (categoryId !== ANY && cats.data && !cats.data.some((c) => c.id === categoryId)) setCategoryId(ANY);
  }, [cats.data, categoryId]);

  // Clock for the countdown, the recording timer and the upload message.
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [busy]);

  useEffect(() => {
    if (stage.kind !== "countdown") return;
    const t = setTimeout(() => {
      if (stage.n > 1) setStage({ kind: "countdown", n: stage.n - 1 });
      else {
        try {
          startRecording();
        } catch {
          setStage({ kind: "failed", title: "Recording didn't start", message: "The microphone stopped before recording could start. Please try again.", canRetryUpload: false });
          return;
        }
        setNow(Date.now());
        setStage({ kind: "recording", startedAt: Date.now() });
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [stage, startRecording]);

  const elapsed = stage.kind === "recording" ? (now - stage.startedAt) / 1000 : 0;
  const remaining = duration - elapsed;

  useEffect(() => {
    if (stage.kind === "recording" && remaining <= 0) void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.kind, remaining]);

  async function generate() {
    setGenerating(true);
    try {
      const t = await speakingService.generateTopic({ difficulty, categoryId: categoryId === ANY ? null : categoryId, avoidTopics: offered });
      setTopic(t);
      setOffered((o) => [...o, t.topic]);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  async function begin() {
    setMicError(null);
    try {
      await recorder.requestMic();
    } catch (err) {
      const name = (err as DOMException).name;
      setMicError(name === "NotAllowedError" || name === "SecurityError"
        ? "Microphone access was blocked. Allow the microphone for this site in your browser's address bar, then press Start again."
        : name === "NotFoundError"
          ? "No microphone was found. Connect one and press Start again."
          : "The microphone could not be started. Check that no other app is using it, then try again.");
      return;
    }
    setStage({ kind: "countdown", n: 3 });
  }

  async function finish() {
    if (stage.kind !== "recording" || finishing.current) return;
    finishing.current = true;
    recording.current = await recorder.stop();
    finishing.current = false;
    await upload();
  }

  async function upload() {
    const audio = recording.current;
    if (!audio || !chosenTopic) return;
    setStage({ kind: "uploading", since: Date.now() });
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
    setStage({ kind: "setup" });
  }

  if (stage.kind === "countdown" || stage.kind === "recording" || stage.kind === "uploading" || stage.kind === "failed") {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="surface overflow-hidden">
          <div className="on-navy px-6 py-7 sm:px-8">
            <p className="text-sm font-medium text-sidebar-foreground">Your topic</p>
            <h2 className="mt-2 text-2xl font-bold !text-navy-foreground">{chosenTopic?.topic}</h2>
            {!!chosenTopic?.hints.length && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {chosenTopic.hints.map((h) => <li key={h} className="rounded-full bg-navy-2 px-3 py-1 text-xs text-navy-foreground">{h}</li>)}
              </ul>
            )}
          </div>
          <div className="flex flex-col items-center px-6 py-12 text-center sm:px-8">
            {stage.kind === "countdown" && (
              <>
                <p className="text-sm text-muted-foreground">Get ready…</p>
                <p key={stage.n} className="mt-2 text-8xl font-extrabold tabular-nums text-navy animate-in zoom-in-50 fade-in duration-500">{stage.n}</p>
              </>
            )}
            {stage.kind === "recording" && (
              <>
                <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" /> Recording
                </div>
                <p className="mt-3 text-7xl font-extrabold tracking-tight tabular-nums" aria-live="off">{clock(remaining)}</p>
                <div className="mt-3 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-secondary">
                  <div className="h-full bg-navy transition-[width] duration-200" style={{ width: `${Math.min(100, (elapsed / duration) * 100)}%` }} />
                </div>
                <MicMeter level={recorder.level} />
                <Button className="mt-8" variant="outline" onClick={() => void finish()}><Square className="fill-current" /> Finish early</Button>
              </>
            )}
            {stage.kind === "uploading" && (
              <>
                <Loader2 className="h-10 w-10 animate-spin text-navy" />
                <p className="mt-4 text-xl font-bold">{now - stage.since < 8000 ? "Transcribing your speech…" : "Analyzing your speaking…"}</p>
                <p className="mt-1 text-sm text-muted-foreground">This can take up to a minute for a long answer. Please keep this page open.</p>
              </>
            )}
            {stage.kind === "failed" && (
              <>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary"><MicOff className="h-6 w-6 text-muted-foreground" /></span>
                <p className="mt-4 text-xl font-bold">{stage.title}</p>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">{stage.message}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {stage.canRetryUpload && recording.current && (
                    <Button variant="gold" onClick={() => void upload()}><Upload /> Try uploading again</Button>
                  )}
                  <Button variant={stage.canRetryUpload ? "outline" : "gold"} onClick={reset}><RotateCcw /> Start over</Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const noSpeakingCategories = cats.data?.length === 0;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Speaking practice"
        subtitle="Get a topic, speak about it out loud, and get feedback on your fluency and grammar."
        actions={<Button variant="outline" asChild><Link to="/speaking/history"><History /> My sessions</Link></Button>}
      />

      <div className="space-y-6">
        <section className="surface space-y-5 p-6">
          <h2 className="text-xl font-bold">1. Choose a topic</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Category</p>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>Any topic</SelectItem>
                  {(cats.data ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />{c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {noSpeakingCategories && (
                <Link to="/categories" search={{ tab: "speaking" }} className="inline-flex items-center gap-1 text-xs font-medium text-navy hover:underline">
                  <Plus className="h-3 w-3" /> Add speaking category
                </Link>
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Difficulty</p>
              <Segmented value={difficulty} onChange={setDifficulty} options={DIFFICULTIES.map((d) => ({ value: d.value, label: d.label, title: d.hint }))} />
            </div>
          </div>

          {custom ? (
            <div className="space-y-1.5">
              <label htmlFor="custom-topic" className="text-sm font-medium">Your topic</label>
              <Input id="custom-topic" value={customText} maxLength={300} autoFocus onChange={(e) => setCustomText(e.target.value)}
                placeholder="e.g. Impact of the T20 format on cricket" />
            </div>
          ) : topic ? (
            <div className="picked rounded-xl border p-5">
              <p className="text-xl font-bold">{topic.topic}</p>
              {topic.hints.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                  {topic.hints.map((h) => <li key={h} className="flex gap-2"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-navy" />{h}</li>)}
                </ul>
              )}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border-strong p-5 text-center text-sm text-muted-foreground">
              Generate a topic, or write your own.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {!custom && (
              <Button variant={chosenTopic ? "outline" : "gold"} onClick={() => void generate()} disabled={generating}>
                {generating ? <Loader2 className="animate-spin" /> : <Sparkles />} {topic ? "Generate another" : "Generate topic"}
              </Button>
            )}
            <Button variant="ghost" onClick={() => setCustom((c) => !c)}>
              <PenLine /> {custom ? "Use a generated topic" : "Write my own topic"}
            </Button>
          </div>
        </section>

        <section className="surface space-y-4 p-6">
          <h2 className="text-xl font-bold">2. Set the timer</h2>
          <Segmented value={duration} onChange={setDuration} options={DURATIONS} />
          <p className="text-sm text-muted-foreground">Recording stops by itself when time runs out. You can also finish early.</p>
        </section>

        <section className="surface flex flex-col items-center gap-3 p-6 text-center">
          {support !== "supported" ? (
            <p className="flex max-w-md items-start gap-2 text-left text-sm text-destructive">
              <MicOff className="mt-0.5 h-4 w-4 shrink-0" />
              {support === "insecure"
                ? "The microphone only works on a secure (https) page. Open Inkwell over https to practise speaking."
                : "This browser can't record audio. Use a recent version of Chrome, Edge, Firefox or Safari."}
            </p>
          ) : (
            <>
              <Button size="lg" variant={chosenTopic ? "gold" : "secondary"} className="px-8" disabled={!chosenTopic} onClick={() => void begin()}>
                <Mic /> Start speaking
              </Button>
              <p className="text-xs text-muted-foreground">
                {chosenTopic ? "You'll get a 3-second countdown. Your audio is only used to make a transcript and is not stored." : "Choose a topic first."}
              </p>
              {micError && <p className="flex max-w-md items-start gap-2 text-left text-sm text-destructive"><MicOff className="mt-0.5 h-4 w-4 shrink-0" />{micError}</p>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Segmented<T extends string | number>({ value, onChange, options }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; title?: string }[];
}) {
  return (
    <div role="radiogroup" className="inline-flex h-11 rounded-lg bg-muted p-1">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} title={o.title} onClick={() => onChange(o.value)}
          className={cn("rounded-sm px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground",
            value === o.value && "bg-card text-foreground shadow-soft")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Ten bars that light up with the microphone level, so the user can see they're being heard. */
function MicMeter({ level }: { level: number }) {
  const bars = 10;
  return (
    <div className="mt-6 flex h-8 items-end gap-1" aria-label="Microphone level">
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className={cn("w-2 rounded-sm transition-colors duration-75", level * bars > i ? "bg-navy" : "bg-border")}
          style={{ height: `${30 + i * 7}%` }} />
      ))}
    </div>
  );
}
