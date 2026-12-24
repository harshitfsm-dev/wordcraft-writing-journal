import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useMemo, useState } from "react";
import { BookMarked, ChevronDown, Copy, MoreHorizontal, NotebookPen, Plus, RefreshCw, Search, Sparkles, Trash2, Volume2, X } from "lucide-react";
import { toast } from "sonner";
import type { SavedWord } from "@/types";
import { useSavedVocab, useVocabMutations } from "@/hooks/useData";
import { ConfirmDialog, EmptyState, PageHeader, Spinner } from "@/components/common";
import { AddWordDialog } from "@/components/vocabulary/AddWordDialog";
import { copy, pronounce } from "@/utils/browserActions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/vocabulary")({
  head: () => pageMeta("My Vocabulary", "Words you saved from your writing or added yourself, with meanings and example sentences."),
  component: VocabularyPage,
});

type Source = "all" | "writing" | "mine";
type Sort = "newest" | "oldest" | "az";
const SOURCES: { value: Source; label: string }[] = [{ value: "all", label: "All" }, { value: "writing", label: "From my writing" }, { value: "mine", label: "Added by me" }];

function VocabularyPage() {
  const q = useSavedVocab();
  const vm = useVocabMutations();
  const [search, setSearch] = useState("");
  const [source, setSource] = useState<Source>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<SavedWord | null>(null);
  const [refreshing, setRefreshing] = useState<string | null>(null);

  const all = useMemo(() => q.data ?? [], [q.data]);
  const list = useMemo(() => {
    const s = search.trim().toLowerCase();
    const shown = all.filter((w) =>
      (source === "all" || (source === "writing") === !!w.sourcePostId) &&
      (!s || w.word.toLowerCase().includes(s) || w.meaning.toLowerCase().includes(s) || !!w.note?.toLowerCase().includes(s)));
    return shown.sort((a, b) =>
      sort === "az" ? a.word.localeCompare(b.word, undefined, { sensitivity: "base" })
        : (sort === "newest" ? -1 : 1) * a.savedAt.localeCompare(b.savedAt));
  }, [all, search, source, sort]);
  const filtered = !!search.trim() || source !== "all";

  const toggle = (id: string, to?: boolean) => setOpen((prev) => {
    const next = new Set(prev);
    if (to ?? !next.has(id)) next.add(id); else next.delete(id);
    return next;
  });

  async function refresh(w: SavedWord) {
    setRefreshing(w.id);
    try {
      await vm.regenerate.mutateAsync(w.id);
      toggle(w.id, true);
      toast.success(`New examples for "${w.word}"`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setRefreshing(null);
    }
  }

  async function remove(w: SavedWord) {
    try {
      await vm.removeById.mutateAsync(w.id);
      toast.success(`"${w.word}" removed`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setDeleting(null);
    }
  }

  if (q.isLoading) return <Spinner label="Loading your words…" />;

  return (
    <div>
      <PageHeader title="My Vocabulary"
        subtitle={all.length ? `${all.length} ${all.length === 1 ? "word" : "words"} to weave into your writing.` : "Words worth keeping, with what they mean and how to use them."}
        actions={<Button variant="gold" onClick={() => setAdding(true)}><Plus /> Add word</Button>} />

      {!all.length ? (
        <EmptyState icon={<BookMarked />} title="No words yet"
          text="Add a word you came across, or save the word ideas from the feedback on any of your entries."
          action={<div className="flex flex-wrap justify-center gap-2">
            <Button variant="gold" onClick={() => setAdding(true)}><Plus /> Add your first word</Button>
            <Button variant="outline" asChild><Link to="/posts">Go to My Writing</Link></Button>
          </div>} />
      ) : (
        <>
          <div className="mb-6 space-y-3">
            <div className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[minmax(0,24rem)_10rem]">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="pl-10" aria-label="Search your words" placeholder="Search words, meanings and notes…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
                <SelectTrigger aria-label="Sort"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="oldest">Oldest first</SelectItem>
                  <SelectItem value="az">A to Z</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div role="group" aria-label="Show" className="inline-flex h-10 rounded-lg bg-muted p-1">
                {SOURCES.map((s) => (
                  <button key={s.value} type="button" aria-pressed={source === s.value} onClick={() => setSource(s.value)}
                    className={cn("rounded-sm px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground", source === s.value && "bg-card text-foreground shadow-soft")}>
                    {s.label}
                  </button>
                ))}
              </div>
              <p role="status" className="text-sm text-muted-foreground">{list.length} {list.length === 1 ? "word" : "words"}</p>
              {filtered && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => { setSearch(""); setSource("all"); }}><X /> Clear filters</Button>}
            </div>
          </div>

          {list.length === 0 ? (
            <EmptyState icon={<Search />} title="No words match"
              text={search.trim() ? `Nothing matches "${search.trim()}". Try another spelling, or add it as a new word.` : "Try showing all words."}
              action={<Button variant="outline" onClick={() => { setSearch(""); setSource("all"); }}>Clear filters</Button>} />
          ) : (
            <div className="surface overflow-hidden">
              {list.map((w, i) => {
                const group = groupOf(w, sort), previous = list[i - 1];
                return (
                  <section key={w.id} aria-label={w.word} className="border-b last:border-b-0">
                    {group && (!previous || groupOf(previous, sort) !== group) && (
                      <h2 className="border-b bg-muted/60 px-5 py-2 text-sm font-semibold sm:px-6">{group}</h2>
                    )}
                    <WordRow w={w} expanded={open.has(w.id)} onToggle={() => toggle(w.id)}
                      refreshing={refreshing === w.id} onRefresh={() => void refresh(w)} onDelete={() => setDeleting(w)} />
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      <AddWordDialog open={adding} onOpenChange={setAdding} onAdded={(w) => { setSearch(""); setSource("all"); setSort("newest"); toggle(w.id, true); }} />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Remove "${deleting?.word}"?`}
        description="The word, its meaning and its example sentences will be removed from your vocabulary." confirmLabel="Remove"
        onConfirm={() => { if (deleting) void remove(deleting); }} />
    </div>
  );
}

function WordRow({ w, expanded, onToggle, refreshing, onRefresh, onDelete }: {
  w: SavedWord; expanded: boolean; onToggle: () => void; refreshing: boolean; onRefresh: () => void; onDelete: () => void;
}) {
  const panelId = `examples-${w.id}`;
  return (
    <article className="flex gap-4 px-5 py-5 sm:gap-5 sm:px-6">
      <span aria-hidden className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-soft text-lg font-bold uppercase text-navy sm:flex">
        {w.word.trim().charAt(0)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-1">
          <h3 className="min-w-0 flex-1 break-words text-xl font-bold leading-snug">{w.word}</h3>
          <Button size="icon" variant="ghost" className="-mt-1 h-9 w-9 shrink-0" aria-label={`Hear "${w.word}"`} onClick={() => pronounce(w.word)}><Volume2 /></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="-mt-1 h-9 w-9 shrink-0" aria-label={`Actions for "${w.word}"`}><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => copy(w.word, `"${w.word}" copied`)}><Copy /> Copy word</DropdownMenuItem>
              <DropdownMenuItem disabled={refreshing} onClick={onRefresh}><RefreshCw /> New examples</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={onDelete}><Trash2 /> Remove</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <p className="mt-1 max-w-prose text-pretty leading-relaxed text-foreground/85">{w.meaning}</p>

        {w.note && (
          <p className="mt-3 flex max-w-prose gap-2.5 rounded-lg bg-gold-soft/60 px-3.5 py-2.5 text-sm leading-relaxed">
            <NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-gold-foreground/70" aria-hidden />
            <span><span className="sr-only">Your note: </span>{w.note}</span>
          </p>
        )}

        {expanded && !refreshing && w.examples.length > 0 && (
          <ol id={panelId} className="mt-4 max-w-prose space-y-2.5 border-l-2 border-navy/15 pl-4">
            {w.examples.map((ex, i) => (
              <li key={i} className="text-[0.9375rem] leading-relaxed text-foreground/90"><Highlighted text={ex} word={w.word} /></li>
            ))}
          </ol>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
          {w.examples.length > 0 && (
            <Button variant="ghost" size="sm" className="-ml-2 h-8 text-navy hover:bg-navy-soft hover:text-navy" aria-expanded={expanded} aria-controls={panelId} onClick={onToggle} disabled={refreshing}>
              {refreshing ? <RefreshCw className="animate-spin" /> : <ChevronDown className={cn("transition-transform duration-200", expanded && "rotate-180")} />}
              {refreshing ? "Writing new examples…" : expanded ? "Hide examples" : `Show ${w.examples.length} ${w.examples.length === 1 ? "example" : "examples"}`}
            </Button>
          )}
          {w.sourcePostId
            ? <Link to="/feedback/$id" params={{ id: w.sourcePostId }} className="inline-flex items-center gap-1 rounded-sm bg-navy-soft px-2 py-1 font-medium text-navy hover:underline"><Sparkles className="h-3 w-3" /> From your writing</Link>
            : <span className="inline-flex items-center gap-1 rounded-sm bg-secondary px-2 py-1 font-medium"><Plus className="h-3 w-3" /> Added by you</span>}
          <span>Saved {formatDate(w.savedAt)}</span>
        </div>
      </div>
    </article>
  );
}

/** The month a word was saved, for headings. A to Z needs none: each row's tile shows its letter. */
function groupOf(w: SavedWord, sort: Sort) {
  if (sort === "az") return null;
  return new Date(w.savedAt).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/** Marks the word, and forms that start with it ("resilient" in "resiliently"), inside a sentence. */
function Highlighted({ text, word }: { text: string; word: string }) {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return <>{text}</>;
  const parts = text.split(new RegExp(`(${escaped}[\\p{L}]*)`, "giu"));
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded-[3px] bg-gold-soft px-0.5 font-semibold text-foreground">{p}</mark> : <Fragment key={i}>{p}</Fragment>))}</>;
}
