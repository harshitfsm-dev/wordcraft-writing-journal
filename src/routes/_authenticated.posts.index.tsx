import { dayKey } from "@/utils/stats";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { CalendarDays, Download, FileDown, FileText, MoreHorizontal, Pencil, PenLine, Search, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Post, SortOption } from "@/types";
import { useCategories, usePostMutations, usePostSearch, usePosts } from "@/hooks/useData";
import { CategoryBadge, ConfirmDialog, EmptyState, PageHeader, Spinner, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { countWords, excerpt, formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { ExportDialog } from "@/components/export/ExportDialog";
import { downloadEntryMarkdown } from "@/utils/exportActions";

export const Route = createFileRoute("/_authenticated/posts/")({
  // Filters live in the address, so they are still there after opening an entry and coming back.
  // The search text is left out: it can be private and would stay in the browser's history.
  validateSearch: z.object({
    category: z.string().optional(),
    status: z.enum(["draft", "analyzed"]).optional().catch(undefined),
    sort: z.enum(["newest", "oldest", "updated", "words"]).optional().catch(undefined),
    from: z.string().optional().catch(undefined),
    to: z.string().optional().catch(undefined),
  }),
  head: () => pageMeta("My Writing", "Browse, search and filter all your entries."),
  component: PostsPage,
});

const PAGE = 20;
const STATUSES = [{ value: undefined, label: "All" }, { value: "analyzed", label: "With feedback" }, { value: "draft", label: "Without" }] as const;
const monthOf = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" });

function PostsPage() {
  const { category = "all", status, sort = "newest", from = "", to = "" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const posts = usePosts();
  const cats = useCategories();
  const { remove } = usePostMutations();
  const [q, setQ] = useState("");
  const [datesOpen, setDatesOpen] = useState(!!(from || to));
  const [limit, setLimit] = useState(PAGE);
  const [deleting, setDeleting] = useState<Post | null>(null);
  const [exporting, setExporting] = useState(false);

  // Wait for a pause in typing before asking the API to search.
  const [search_, setSearch_] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setSearch_(q), 300);
    return () => clearTimeout(t);
  }, [q]);
  const filtered = usePostSearch({ search: search_, categoryId: category, from, to, sort });
  const found = filtered.data ?? [];
  const list = status ? found.filter((p) => p.status === status) : found;
  const catMap = new Map((cats.data ?? []).map((c) => [c.id, c]));
  const dirty = q || category !== "all" || status || from || to || sort !== "newest";

  type Filters = { category?: string; status?: "draft" | "analyzed" | undefined; sort?: SortOption; from?: string; to?: string };
  /** Changes some filters. Default values are left out of the address. */
  function filter(change: Filters) {
    const next = { category, status, sort, from, to, ...change };
    setLimit(PAGE);
    void navigate({
      replace: true,
      search: {
        category: next.category === "all" ? undefined : next.category, status: next.status,
        sort: next.sort === "newest" ? undefined : next.sort, from: next.from || undefined, to: next.to || undefined,
      },
    });
  }
  function preset(kind: "7" | "30" | "month") {
    const now = new Date();
    const start = new Date(now);
    if (kind === "month") start.setDate(1);
    else start.setDate(now.getDate() - Number(kind) + 1);
    filter({ from: dayKey(start), to: dayKey(now) });
  }
  function clear() {
    setQ("");
    setDatesOpen(false);
    filter({ category: "all", status: undefined, sort: "newest", from: "", to: "" });
  }
  // Months only make sense while the list is in date order.
  const byMonth = sort === "newest" || sort === "oldest";
  const shown = list.slice(0, limit);

  if (posts.isLoading || cats.isLoading || filtered.isLoading) return <Spinner label="Loading your writing…" />;

  return (
    <div>
      <PageHeader title="My Writing" subtitle="All your thoughts, ideas, and stories in one place."
        actions={<>
          <Button variant="outline" onClick={() => setExporting(true)} disabled={!posts.data?.length}><Download /> Export</Button>
          <Button variant="gold" asChild><Link to="/new"><PenLine /> Write New Entry</Link></Button>
        </>} />

      <div className="mb-6 space-y-3">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-[1fr_12rem_11rem_auto]">
          <div className="relative col-span-2 lg:col-span-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} aria-label="Search your entries" placeholder="Search by title or content…" className="pl-10" />
          </div>
          <Select value={category} onValueChange={(v) => filter({ category: v })}>
            <SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              <SelectItem value="none">Uncategorized</SelectItem>
              {cats.data?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => filter({ sort: v as SortOption })}>
            <SelectTrigger aria-label="Sort"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="updated">Recently updated</SelectItem>
              <SelectItem value="words">Most words</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" className="col-span-2 h-11 lg:col-span-1" aria-expanded={datesOpen} onClick={() => setDatesOpen((o) => !o)}>
            <CalendarDays /> {from || to ? `${from ? formatDate(`${from}T00:00`) : "Start"} to ${to ? formatDate(`${to}T00:00`) : "today"}` : "Dates"}
          </Button>
        </div>
        {datesOpen && (
          <div className="surface flex flex-wrap items-center gap-2 p-3 text-sm">
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <Input type="date" aria-label="Start date" value={from} onChange={(e) => filter({ from: e.target.value })} className="min-w-0 flex-1 px-2.5 text-sm sm:w-40 sm:flex-none" />
              <span className="text-muted-foreground">to</span>
              <Input type="date" aria-label="End date" value={to} onChange={(e) => filter({ to: e.target.value })} className="min-w-0 flex-1 px-2.5 text-sm sm:w-40 sm:flex-none" />
            </div>
            <Button size="sm" variant="secondary" onClick={() => preset("7")}>Last 7 days</Button>
            <Button size="sm" variant="secondary" onClick={() => preset("30")}>Last 30 days</Button>
            <Button size="sm" variant="secondary" onClick={() => preset("month")}>This month</Button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div role="group" aria-label="Show" className="inline-flex h-10 rounded-lg bg-muted p-1">
            {STATUSES.map((s) => (
              <button key={s.label} type="button" aria-pressed={status === s.value} onClick={() => filter({ status: s.value })}
                className={cn("rounded-sm px-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground", status === s.value && "bg-card text-foreground shadow-soft")}>
                {s.label}
              </button>
            ))}
          </div>
          <p role="status" className="text-sm text-muted-foreground">{list.length} {list.length === 1 ? "entry" : "entries"}</p>
          {dirty && <Button size="sm" variant="ghost" onClick={clear} className="ml-auto"><X /> Clear filters</Button>}
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<FileText />} title={posts.data?.length ? "No entries match your filters" : "No entries yet."}
          text={posts.data?.length ? "Try a different search or clear your filters." : "Your next great thought starts here."}
          action={posts.data?.length ? <Button variant="outline" onClick={clear}>Clear filters</Button> : <Button asChild><Link to="/new">Write New Entry</Link></Button>} />
      ) : (
        <div className="surface overflow-hidden">
          {shown.map((p, i) => {
            const day = new Date(p.createdAt), previous = shown[i - 1];
            return (
              <div key={p.id}>
                {byMonth && (!previous || monthOf(previous.createdAt) !== monthOf(p.createdAt)) && (
                  <h2 className="border-b bg-muted/60 px-5 py-2 text-sm font-semibold sm:px-6">{monthOf(p.createdAt)}</h2>
                )}
                <article className="relative flex gap-4 border-b px-5 py-5 transition-colors hover:bg-navy-soft/50 sm:gap-6 sm:px-6">
                  <p className="w-9 shrink-0 text-center" title={formatDate(p.createdAt)}>
                    <span className="block text-2xl font-extrabold leading-none tabular-nums">{day.getDate()}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{day.toLocaleDateString("en-US", byMonth ? { weekday: "short" } : { month: "short" })}</span>
                  </p>
                  <div className="min-w-0 flex-1">
                    {/* The link covers the whole row; the buttons sit above it. */}
                    <h3 className="text-lg font-bold leading-snug"><Link to="/posts/$id" params={{ id: p.id }} className="after:absolute after:inset-0 after:content-['']">{p.title}</Link></h3>
                    <p className="mt-1 line-clamp-2 text-muted-foreground">{excerpt(p.content, 220) || "Nothing written yet."}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                      <CategoryBadge category={p.categoryId ? catMap.get(p.categoryId) : null} />
                      <StatusBadge post={p} />
                      <span>{countWords(p.content)} words</span>
                      {sort === "updated" && <span>Updated {formatDate(p.updatedAt)}</span>}
                    </div>
                    {/* On a phone the button doesn't fit beside the text. */}
                    <RowAction p={p} className="relative mt-3 sm:hidden" />
                  </div>
                  <div className="relative flex shrink-0 items-start gap-1 self-start">
                    <RowAction p={p} className="max-sm:hidden" />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={`Actions for "${p.title}"`} className="h-9 w-9"><MoreHorizontal /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {p.status === "analyzed" && <DropdownMenuItem onClick={() => navigate({ to: "/feedback/$id", params: { id: p.id } })}><Sparkles /> See feedback</DropdownMenuItem>}
                        <DropdownMenuItem onClick={() => navigate({ to: "/edit/$id", params: { id: p.id } })}><Pencil /> Edit</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void downloadEntryMarkdown(p, catMap.get(p.categoryId ?? "") ?? null)}><FileDown /> Download Markdown</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleting(p)}><Trash2 /> Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}
      {list.length > limit && (
        <div className="mt-6 text-center"><Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>Show more</Button></div>
      )}

      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete this entry?"
        description={`"${deleting?.title}" and its feedback will be permanently removed.`}
        onConfirm={async () => { if (deleting) { await remove.mutateAsync(deleting.id); toast.success("Entry deleted"); setDeleting(null); } }} />

      <ExportDialog open={exporting} onOpenChange={setExporting} posts={posts.data ?? []} visible={list} />
    </div>
  );
}

/** The most likely next step for an entry: read its feedback, get some, or finish writing. */
function RowAction({ p, className }: { p: Post; className: string }) {
  return (
    <Button size="sm" variant="outline" className={className} asChild>
      {p.status === "draft" && !p.isPublished
        ? <Link to="/edit/$id" params={{ id: p.id }}><Pencil /> Continue</Link>
        : <Link to="/feedback/$id" params={{ id: p.id }}><Sparkles /> {p.status === "analyzed" ? "See feedback" : "Get feedback"}</Link>}
    </Button>
  );
}
