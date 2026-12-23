import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const MAX_OWN_POINTS = 5;

interface Props {
  hints: string[];
  /** Points the user added. They stay in the browser. */
  own: string[];
  onOwnChange: (own: string[]) => void;
  /** While speaking, points are ticked off instead of edited. */
  live: boolean;
  done: Set<string>;
  onToggle: (point: string) => void;
  /** The point to bring up next, when the speaker has gone quiet. */
  nudge: string | null;
}

const row = "flex min-h-10 items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm";

/** What to talk about: planned before speaking, ticked off while speaking. Sits on navy. */
export function TalkingPoints({ hints, own, onOwnChange, live, done, onToggle, nudge }: Props) {
  const [draft, setDraft] = useState("");
  const all = [...hints, ...own];

  if (live) {
    return (
      <ul className="flex flex-wrap gap-2" aria-label="Talking points">
        {all.map((p) => (
          <li key={p}>
            <button type="button" aria-pressed={done.has(p)} onClick={() => onToggle(p)}
              className={cn(row, "transition-colors", done.has(p) ? "border-transparent text-sidebar-foreground line-through"
                : nudge === p ? "border-gold text-navy-foreground" : "border-sidebar-border bg-navy-2 text-navy-foreground hover:border-sidebar-foreground")}>
              <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border", done.has(p) ? "border-transparent bg-navy-2" : "border-sidebar-foreground")}>
                {done.has(p) && <Check className="h-3 w-3" />}
              </span>
              {p}
            </button>
          </li>
        ))}
      </ul>
    );
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    const p = draft.trim();
    if (p && !all.includes(p)) onOwnChange([...own, p]);
    setDraft("");
  }

  return (
    <ul className="flex flex-wrap gap-2" aria-label="Talking points">
      {hints.map((p) => <li key={p} className={cn(row, "border-transparent bg-navy-2 text-navy-foreground")}>{p}</li>)}
      {own.map((p) => (
        <li key={p} className={cn(row, "border-transparent bg-navy-2 pr-1 text-navy-foreground")}>
          {p}
          <button type="button" aria-label={`Remove "${p}"`} onClick={() => onOwnChange(own.filter((x) => x !== p))}
            className="rounded-sm p-1.5 text-sidebar-foreground hover:text-navy-foreground"><X className="h-3.5 w-3.5" /></button>
        </li>
      ))}
      {own.length < MAX_OWN_POINTS && (
        <li>
          <form onSubmit={add} className={cn(row, "border-dashed border-sidebar-foreground/50 py-0 pr-1 focus-within:border-gold")}>
            <input value={draft} maxLength={80} onChange={(e) => setDraft(e.target.value)} aria-label="Add your own point" placeholder="Add your own point"
              className="h-9 w-36 bg-transparent text-navy-foreground outline-none placeholder:text-sidebar-foreground" />
            <button type="submit" aria-label="Add point" disabled={!draft.trim()} className="rounded-sm p-1.5 text-sidebar-foreground hover:text-navy-foreground disabled:opacity-40">
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </li>
      )}
    </ul>
  );
}
