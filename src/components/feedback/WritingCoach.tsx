import { useEffect, useMemo, useRef, useState } from "react";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Copy, Eye, FilePlus2, Loader2, Undo2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import type { Post, WritingFeedback } from "@/types";
import { usePostMutations } from "@/hooks/useData";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { copy, readAloud } from "@/utils/browserActions";
import { applyCorrections, markCorrections, type Correction } from "@/utils/corrections";
import { stripHtml } from "@/utils/text";
import { cn } from "@/lib/utils";

/**
 * The entry with every correction marked. Each one is a small exercise: think of the fix, check it,
 * and pick the ones to keep. Picked corrections go into the entry together, with one save.
 */
export function WritingCoach({ post, feedback, corrections }: { post: Post; feedback: WritingFeedback; corrections: Correction[] }) {
  const navigate = useNavigate();
  const { update } = usePostMutations();
  const [at, setAt] = useState(0);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [used, setUsed] = useState<Set<string>>(new Set());
  const text = useRef<HTMLDivElement>(null);

  // Saving removes corrections from the list, so the position can be past the end.
  const index = Math.min(at, corrections.length - 1);
  const current = corrections[index];
  const shown = !!current && checked.has(current.id);
  const picked = corrections.filter((c) => used.has(c.id));

  // React rewrites the text whenever it gets a new object here, which would lose the keyboard's place.
  const marked = useMemo(() => asHtml(markCorrections(post, corrections, used)), [post, corrections, used]);
  const improved = useMemo(() => {
    const fits = !post.feedbackOutdated && corrections.length > 0;
    return fits ? asHtml(markCorrections(post, corrections, new Set(corrections.map((c) => c.id)), false))
      : { title: null, content: { __html: feedback.improvedVersion.content } };
  }, [post, corrections, feedback]);

  useBlocker({
    shouldBlockFn: () => picked.length > 0 && !update.isPending && !window.confirm("Leave without saving? The corrections you picked won't be in your entry."),
    enableBeforeUnload: () => picked.length > 0,
  });

  // The text is one block of HTML, so the chosen correction is marked on it directly. That way
  // choosing one doesn't rebuild the text and lose the keyboard's place in it.
  useEffect(() => {
    text.current?.querySelectorAll<HTMLElement>("[data-fix]").forEach((el) => {
      const on = Number(el.dataset["fix"]) === index;
      el.toggleAttribute("data-on", on);
      if (el.getAttribute("role") === "button") el.setAttribute("aria-pressed", String(on));
    });
  });

  function go(to: number) {
    setAt(to);
    // Only scrolls when the sentence is off screen.
    text.current?.querySelector(`[data-fix="${to}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function pick(e: React.SyntheticEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-fix]");
    if (!el) return;
    e.preventDefault(); // A link inside a marked sentence picks the sentence.
    setAt(Number(el.dataset["fix"]));
  }

  function toggle(c: Correction) {
    setUsed((u) => { const n = new Set(u); if (!n.delete(c.id)) n.add(c.id); return n; });
  }

  async function undo(before: { title: string; content: string }) {
    try {
      await update.mutateAsync({ id: post.id, patch: before, fromFeedback: true });
      toast.success("Your entry is back as it was");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function save() {
    const before = { title: post.title, content: post.content }, count = picked.length;
    try {
      await update.mutateAsync({ id: post.id, patch: applyCorrections(post, picked), fromFeedback: true });
      setUsed(new Set());
      toast.success(`${count} ${count === 1 ? "correction" : "corrections"} saved to your entry`, {
        duration: 10_000, action: { label: "Undo", onClick: () => void undo(before) },
      });
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Go over your writing</h2>
          <p className="mt-1 text-muted-foreground">
            {corrections.length ? "Tap a sentence with marked words, think of how you'd fix it, then check." : "There's nothing left to correct in this entry."}
          </p>
        </div>
        {picked.length < corrections.length && (
          <Button variant="outline" onClick={() => { const all = new Set(corrections.map((c) => c.id)); setChecked(all); setUsed(all); }}><Check /> Use all corrections</Button>
        )}
      </div>

      <Tabs defaultValue="mine" className="mt-4">
        <TabsList>
          <TabsTrigger value="mine">Your writing</TabsTrigger>
          <TabsTrigger value="improved">Improved version</TabsTrigger>
        </TabsList>

        <TabsContent value="mine" className={cn("mt-4 grid items-start gap-4", current && "lg:grid-cols-[1.4fr_1fr]")}>
          <div ref={text} onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") pick(e); }} className="surface min-w-0 p-5 sm:p-8">
            <h3 className="mb-5 font-serif text-3xl font-semibold leading-tight" dangerouslySetInnerHTML={marked.title} />
            <div className="prose-ink" dangerouslySetInnerHTML={marked.content} />
          </div>
          {current && (
            <div className="surface min-w-0 p-5 max-lg:sticky max-lg:bottom-20 max-lg:max-h-[55vh] max-lg:overflow-y-auto max-lg:shadow-lift lg:sticky lg:top-6">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold tabular-nums">Correction {index + 1} of {corrections.length}</p>
                <div className="-mr-2 flex">
                  <Button size="icon" variant="ghost" aria-label="Previous correction" disabled={index === 0} onClick={() => go(index - 1)}><ChevronLeft /></Button>
                  <Button size="icon" variant="ghost" aria-label="Next correction" disabled={index === corrections.length - 1} onClick={() => go(index + 1)}><ChevronRight /></Button>
                </div>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">You wrote</p>
              <p className={cn("break-words font-serif text-xl leading-snug", shown && "text-muted-foreground")}><Words c={current} side={shown ? "struck" : "mine"} /></p>
              <div aria-live="polite">
                {shown ? (
                  <div key={current.id} className="animate-in fade-in slide-in-from-top-2 duration-200">
                    <p className="mt-4 text-sm text-muted-foreground">{current.improved ? "Write this instead" : "Leave this out"}</p>
                    {current.improved && <p className="break-words font-serif text-xl leading-snug"><Words c={current} side="improved" /></p>}
                  </div>
                ) : <p className="mt-3 text-sm">How would you write it?</p>}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {shown ? (
                  <>
                    <Button variant={used.has(current.id) ? "outline" : "default"} onClick={() => toggle(current)}>
                      {used.has(current.id) ? <Undo2 /> : <Check />} {used.has(current.id) ? "Keep mine" : "Use this"}
                    </Button>
                    {current.improved && <Button variant="ghost" onClick={() => readAloud(current.improved)}><Volume2 /> Hear it</Button>}
                  </>
                ) : (
                  <>
                    <Button onClick={() => setChecked((c) => new Set(c).add(current.id))}><Eye /> Show correction</Button>
                    {corrections.length > 1 && <Button variant="ghost" onClick={() => setChecked(new Set(corrections.map((c) => c.id)))}>Show all</Button>}
                  </>
                )}
              </div>
              {picked.length > 0 && (
                <div className="mt-5 border-t pt-4">
                  <Button variant="gold" className="w-full" disabled={update.isPending} onClick={() => void save()}>
                    {update.isPending && <Loader2 className="animate-spin" />} Save {picked.length} {picked.length === 1 ? "correction" : "corrections"} to my entry
                  </Button>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="improved" className="mt-4">
          <div className="surface p-5 sm:p-8">
            <h3 className="mb-5 font-serif text-3xl font-semibold leading-tight">
              {improved.title === null ? feedback.improvedVersion.title : <span dangerouslySetInnerHTML={improved.title} />}
            </h3>
            <div className="prose-ink" dangerouslySetInnerHTML={improved.content} />
            <div className="mt-6 flex flex-wrap gap-2 border-t pt-5">
              <Button variant="outline" onClick={() => readAloud(stripHtml(feedback.improvedVersion.content))}><Volume2 /> Hear it</Button>
              <Button variant="ghost" onClick={() => copy(`${feedback.improvedVersion.title}\n\n${stripHtml(feedback.improvedVersion.content)}`, "Improved version copied")}><Copy /> Copy</Button>
              <Button variant="ghost" onClick={() => void navigate({ to: "/new", search: { from: post.id } })}><FilePlus2 /> Start a new entry from it</Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </section>
  );
}

const asHtml = (m: { title: string; content: string }) => ({ title: { __html: m.title }, content: { __html: m.content } });

/** One side of a correction, with the words that change picked out. */
function Words({ c, side }: { c: Correction; side: "mine" | "struck" | "improved" }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  c.edits.forEach((e, i) => {
    const from = e.from - c.from, to = e.to - c.from;
    out.push(c.original.slice(at, from));
    if (side === "improved") { if (e.text.trim()) out.push(<mark key={i} className="mark-gold px-0 text-foreground">{e.text}</mark>); else out.push(e.text); }
    else if (to > from) out.push(<span key={i} className={side === "mine" ? "fix-old" : "line-through decoration-destructive"}>{c.original.slice(from, to)}</span>);
    else if (side === "mine") out.push(<span key={i} className="fix-gap" />);
    at = to;
  });
  out.push(c.original.slice(at));
  return <>{out}</>;
}
