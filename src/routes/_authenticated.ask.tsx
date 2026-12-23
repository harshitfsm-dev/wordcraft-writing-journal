import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, FileText, Loader2, MessageCircleQuestion, Paperclip, RotateCcw } from "lucide-react";
import type { Answer, AnswerSource, ChatTurn } from "@/types";
import { useChat } from "@/hooks/useData";
import { MAX_QUESTION_LENGTH } from "@/services/chatService";
import { parseAnswer } from "@/utils/answer";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/ask")({
  head: () => pageMeta("Ask My Journal", "Ask a question and get an answer from your own entries."),
  component: AskPage,
});

/** After this long, explain the wait: the service stops when idle and takes a while to start. */
const SLOW_AFTER_MS = 8000;

function AskPage() {
  const { turns, waiting, ask, retry, clear } = useChat();
  const [question, setQuestion] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLLIElement>(null);
  // Goes up when a question is asked and again when it is answered.
  const progress = turns.length + turns.filter((t) => t.answer || t.error).length;
  const shown = useRef(progress);

  // Keep the latest question and its answer in view, clear of the question box. A long answer is
  // shown from its start. Not when returning to the page.
  useEffect(() => {
    if (progress > shown.current) latest.current?.scrollIntoView({ block: "nearest" });
    shown.current = progress;
  }, [progress]);

  function send() {
    const text = question.trim();
    if (!text || waiting) return;
    ask(text);
    setQuestion("");
    input.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent) {
    // Enter also confirms a word when typing in, for example, Hindi or Japanese.
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    send();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Ask My Journal"
        subtitle="Ask a question and get an answer from your own entries, with links to them."
        actions={turns.length > 0 && <Button variant="outline" onClick={() => { clear(); input.current?.focus(); }}><RotateCcw /> Start over</Button>}
      />

      {turns.length === 0 ? (
        <div className="surface flex flex-col items-center px-6 py-16 text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-navy-soft text-navy"><MessageCircleQuestion /></span>
          <h2 className="text-xl font-bold">What would you like to find?</h2>
          <p className="mt-2 max-w-md text-pretty text-muted-foreground">
            Answers come from your entries and the PDF and Markdown files attached to them. Only you can search your journal.
          </p>
        </div>
      ) : (
        <ol className="space-y-10" aria-label="Questions and answers">
          {turns.map((turn, i) => (
            <li key={turn.id} ref={i === turns.length - 1 ? latest : undefined} className="scroll-mb-52 scroll-mt-20 lg:scroll-mb-36 lg:scroll-mt-8">
              <Turn turn={turn} canRetry={!waiting} onRetry={() => retry(turn)} />
            </li>
          ))}
        </ol>
      )}

      <form className="sticky bottom-20 mt-10 lg:bottom-4" onSubmit={(e: FormEvent) => { e.preventDefault(); send(); }}>
        <div className="flex items-end gap-2 rounded-2xl border border-input bg-card p-2 shadow-lift transition-[border-color,box-shadow] has-[textarea:focus]:picked">
          <label htmlFor="question" className="sr-only">Your question</label>
          <Textarea id="question" ref={input} rows={1} autoFocus value={question} maxLength={MAX_QUESTION_LENGTH}
            onChange={(e) => setQuestion(e.target.value)} onKeyDown={onKeyDown} aria-describedby="question-hint"
            placeholder="e.g. Which lake did I walk to?"
            className="field-sizing-content max-h-40 min-h-10 resize-none border-0 px-2.5 py-2 text-base !shadow-none md:text-base" />
          <Button type="submit" size="icon" variant="gold" aria-label="Ask" className="rounded-lg" disabled={!question.trim() || waiting}><ArrowUp /></Button>
        </div>
        <p id="question-hint" className="mt-2 bg-background/90 text-center text-xs text-muted-foreground">
          Each question is answered on its own, so include the details it needs.
        </p>
      </form>
    </div>
  );
}

function Turn({ turn, canRetry, onRetry }: { turn: ChatTurn; canRetry: boolean; onRetry: () => void }) {
  return (
    <>
      <h2 className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-navy px-4 py-2.5 text-base font-medium tracking-normal text-navy-foreground">{turn.question}</h2>
      <div className="mt-5" aria-live="polite">
        {turn.answer ? <AnswerView answer={turn.answer} />
          : turn.error ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-destructive">{turn.error}</p>
              <Button size="sm" variant="outline" disabled={!canRetry} onClick={onRetry}><RotateCcw /> Try again</Button>
            </div>
          ) : <Waiting since={turn.askedAt} />}
      </div>
    </>
  );
}

function Waiting({ since }: { since: number }) {
  const [slow, setSlow] = useState(() => Date.now() - since > SLOW_AFTER_MS);
  useEffect(() => {
    if (slow) return;
    const t = setTimeout(() => setSlow(true), since + SLOW_AFTER_MS - Date.now());
    return () => clearTimeout(t);
  }, [slow, since]);
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-navy" />
      {slow ? "Still working. The first question after a quiet spell can take up to a minute." : "Reading your entries…"}
    </p>
  );
}

function AnswerView({ answer }: { answer: Answer }) {
  return (
    <>
      <p className="whitespace-pre-wrap break-words text-lg leading-relaxed">
        {parseAnswer(answer).map((part, i) =>
          part.kind === "citation" ? (
            <Link key={i} to="/posts/$id" params={{ id: part.postId }} aria-label={`Source ${part.number}: ${answer.sources[part.number - 1]?.title}`}
              className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-[6px] bg-navy-soft px-1 align-text-top text-xs font-bold text-navy hover:bg-navy hover:text-navy-foreground">
              {part.number}
            </Link>
          ) : part.bold ? <strong key={i}>{part.text}</strong> : part.text,
        )}
      </p>
      {answer.sources.length > 0 ? (
        <ol className="mt-5 space-y-3" aria-label="Sources">
          {answer.sources.map((s, i) => <li key={s.postId}><SourceCard source={s} number={i + 1} /></li>)}
        </ol>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">A new or edited entry can take a minute to become searchable.</p>
      )}
    </>
  );
}

function SourceCard({ source, number }: { source: AnswerSource; number: number }) {
  return (
    <Link to="/posts/$id" params={{ id: source.postId }} className="surface surface-link flex gap-3 p-4">
      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[6px] bg-navy-soft px-1 text-xs font-bold text-navy">{number}</span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 font-semibold text-foreground"><FileText className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{source.title}</span></span>
        {source.fileName && <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Paperclip className="h-3 w-3 shrink-0" /><span className="truncate">{source.fileName}</span></span>}
        {source.excerpt && <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">{source.excerpt}</span>}
      </span>
    </Link>
  );
}
