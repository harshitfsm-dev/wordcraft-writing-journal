import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import { Download, Eye, FileDown, FileText, MoreHorizontal, Pencil, PenLine, Search, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Post, SortOption } from "@/types";
import { useCategories, usePostMutations, usePosts } from "@/hooks/useData";
import { filterPosts } from "@/services/postService";
import { CategoryBadge, ConfirmDialog, EmptyState, PageHeader, Spinner, StatusBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { countWords, excerpt, formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";
import { ExportDialog } from "@/components/export/ExportDialog";
import { exportService } from "@/services/exportService";
import { deliverFile } from "@/utils/download";

export const Route = createFileRoute("/_authenticated/posts/")({
  validateSearch: z.object({ category: z.string().optional() }),
  head: () => pageMeta("My Writing", "Browse, search and filter all your entries."),
  component: PostsPage,
});

const PAGE = 6;
const iso = (d: Date) => d.toISOString().slice(0, 10);

function PostsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const posts = usePosts();
  const cats = useCategories();
  const { remove } = usePostMutations();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState(search.category ?? "all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [limit, setLimit] = useState(PAGE);
  const [deleting, setDeleting] = useState<Post | null>(null);
  const [exporting, setExporting] = useState(false);

  const list = useMemo(() => filterPosts(posts.data ?? [], { search: q, categoryId: category, from, to, sort }), [posts.data, q, category, from, to, sort]);
  const catMap = new Map((cats.data ?? []).map((c) => [c.id, c]));
  const dirty = q || category !== "all" || from || to || sort !== "newest";

  function preset(kind: "7" | "30" | "month") {
    const now = new Date();
    const start = new Date(now);
    if (kind === "month") start.setDate(1);
    else start.setDate(now.getDate() - Number(kind) + 1);
    setFrom(iso(start));
    setTo(iso(now));
  }
  function clear() { setQ(""); setCategory("all"); setFrom(""); setTo(""); setSort("newest"); }

  async function downloadEntry(p: Post) {
    try {
      const { blob, filename } = await exportService.exportPost(p, { category: p.categoryId ? catMap.get(p.categoryId) ?? null : null });
      await deliverFile(blob, filename);
      toast.success("Markdown file downloaded");
    } catch {
      toast.error("Export failed. Please try again.");
    }
  }

  if (posts.isLoading || cats.isLoading) return <Spinner label="Loading your writing…" />;

  return (
    <div>
      <PageHeader title="My Writing" subtitle="All your thoughts, ideas, and stories in one place."
        actions={<>
          <Button variant="outline" onClick={() => setExporting(true)} disabled={!posts.data?.length}><Download /> Export</Button>
          <Button variant="gold" asChild><Link to="/new"><PenLine /> Write New Entry</Link></Button>
        </>} />

      <div className="surface mb-6 space-y-3 p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title or content…" className="pl-9" />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="md:w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="none">Uncategorized</SelectItem>
              {cats.data?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
            <SelectTrigger className="md:w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest First</SelectItem>
              <SelectItem value="oldest">Oldest First</SelectItem>
              <SelectItem value="updated">Recently Updated</SelectItem>
              <SelectItem value="words">Most Words</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Input type="date" aria-label="Start date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
          <span className="text-muted-foreground">to</span>
          <Input type="date" aria-label="End date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
          <Button size="sm" variant="secondary" onClick={() => preset("7")}>Last 7 Days</Button>
          <Button size="sm" variant="secondary" onClick={() => preset("30")}>Last 30 Days</Button>
          <Button size="sm" variant="secondary" onClick={() => preset("month")}>This Month</Button>
          {dirty && <Button size="sm" variant="ghost" onClick={clear} className="ml-auto"><X /> Clear Filters</Button>}
        </div>
      </div>

      <p className="mb-3 text-sm text-muted-foreground">{list.length} {list.length === 1 ? "entry" : "entries"}</p>

      {list.length === 0 ? (
        <EmptyState icon={<FileText />} title={posts.data?.length ? "No entries match your filters" : "No entries yet."}
          text={posts.data?.length ? "Try a different search or clear your filters." : "Your next great thought starts here."}
          action={posts.data?.length ? <Button variant="outline" onClick={clear}>Clear Filters</Button> : <Button variant="gold" asChild><Link to="/new">Write New Entry</Link></Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.slice(0, limit).map((p) => (
            <article key={p.id} className="surface group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryBadge category={p.categoryId ? catMap.get(p.categoryId) : null} />
                  <StatusBadge status={p.status} outdated={p.feedbackOutdated} />
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label="Post actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => navigate({ to: "/posts/$id", params: { id: p.id } })}><Eye /> View</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate({ to: "/edit/$id", params: { id: p.id } })}><Pencil /> Edit</DropdownMenuItem>
                    {p.status === "analyzed" && (
                      <DropdownMenuItem onClick={() => navigate({ to: "/feedback/$id", params: { id: p.id } })}><Sparkles /> View Writing Feedback</DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => void downloadEntry(p)}><FileDown /> Download Markdown</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive" onClick={() => setDeleting(p)}><Trash2 /> Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <Link to="/posts/$id" params={{ id: p.id }} className="mt-3 flex-1">
                <h3 className="font-serif text-xl font-semibold group-hover:text-navy-2">{p.title}</h3>
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{excerpt(p.content, 180) || "No content yet."}</p>
              </Link>
              <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
                <span>Created {formatDate(p.createdAt)}</span>
                <span>Updated {formatDate(p.updatedAt)}</span>
                <span className="ml-auto font-medium text-navy">{countWords(p.content)} words</span>
              </div>
            </article>
          ))}
        </div>
      )}
      {list.length > limit && (
        <div className="mt-6 text-center"><Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>Load more</Button></div>
      )}

      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete this entry?"
        description={`"${deleting?.title}" and its feedback will be permanently removed.`}
        onConfirm={async () => { if (deleting) { await remove.mutateAsync(deleting.id); toast.success("Entry deleted"); setDeleting(null); } }} />

      <ExportDialog open={exporting} onOpenChange={setExporting} posts={posts.data ?? []} visible={list} />
    </div>
  );
}
