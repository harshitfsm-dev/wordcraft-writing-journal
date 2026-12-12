import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { Folder, Mic, Pencil, PenLine, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Category, CategoryType } from "@/types";
import { useCategories, useCategoryMutations } from "@/hooks/useData";
import { ConfirmDialog, EmptyState, PageHeader, Spinner } from "@/components/common";
import { CategoryFormDialog } from "@/components/categories/CategoryFormDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/categories")({
  validateSearch: z.object({ tab: z.enum(["writing", "speaking"]).optional() }),
  head: () => pageMeta("Categories", "Create and organize the categories for your writing and speaking practice."),
  component: CategoriesPage,
});

const TABS: Record<"writing" | "speaking", { type: CategoryType; unit: [string, string]; empty: string; subtitle: string }> = {
  writing: {
    type: "WRITING", unit: ["post", "posts"], subtitle: "Shape your writing into themes that matter to you.",
    empty: "Create your first category to start organizing your entries.",
  },
  speaking: {
    type: "SPEAKING", unit: ["session", "sessions"], subtitle: "Subjects you want to practise speaking about. Topics are generated from them.",
    empty: "Add a subject such as \"Cricket\" or \"AI\" to get speaking topics about it.",
  },
};

function CategoriesPage() {
  const { tab = "writing" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const t = TABS[tab];
  const cats = useCategories(t.type);
  const { remove } = useCategoryMutations();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const plural = (n: number) => `${n} ${n === 1 ? t.unit[0] : t.unit[1]}`;
  const openNew = () => { setEditing(null); setFormOpen(true); };

  return (
    <div>
      <PageHeader
        title="Categories"
        subtitle={t.subtitle}
        actions={<Button variant="gold" onClick={openNew}><Plus /> New {tab} category</Button>}
      />
      <Tabs value={tab} onValueChange={(v) => navigate({ search: { tab: v as typeof tab }, replace: true })} className="mb-6">
        <TabsList>
          <TabsTrigger value="writing"><PenLine className="mr-1.5 h-4 w-4" /> Writing</TabsTrigger>
          <TabsTrigger value="speaking"><Mic className="mr-1.5 h-4 w-4" /> Speaking</TabsTrigger>
        </TabsList>
      </Tabs>

      {cats.isLoading ? <Spinner /> : cats.data?.length === 0 ? (
        <EmptyState icon={tab === "speaking" ? <Mic /> : <Folder />} title={`No ${tab} categories yet`} text={t.empty}
          action={<Button variant="gold" onClick={openNew}><Plus /> Create category</Button>} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cats.data?.map((c) => (
            <div key={c.id} className="surface group relative overflow-hidden p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: c.color }} />
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: `${c.color}22`, color: c.color }}>
                  {tab === "speaking" ? <Mic className="h-5 w-5" /> : <Folder className="h-5 w-5" />}
                </span>
                <div className="flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setEditing(c); setFormOpen(true); }}><Pencil /></Button>
                  <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => { setDeleting(c); }}><Trash2 className="text-destructive" /></Button>
                </div>
              </div>
              <h3 className="mt-4 text-lg font-semibold">{c.name}</h3>
              <p className="mt-1 line-clamp-2 min-h-10 text-sm text-muted-foreground">{c.description || "No description"}</p>
              <div className="mt-5 flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
                {tab === "speaking" ? (
                  <Link to="/speaking/history" search={{ category: c.id }} className="font-semibold text-navy hover:underline">{plural(c.usageCount)}</Link>
                ) : (
                  <Link to="/posts" search={{ category: c.id }} className="font-semibold text-navy hover:underline">{plural(c.usageCount)}</Link>
                )}
                <span>Created {formatDate(c.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <CategoryFormDialog open={formOpen} onOpenChange={setFormOpen} category={editing} type={t.type} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.name}"?`}
        description={tab === "speaking"
          ? `This category has ${plural(deleting?.usageCount ?? 0)}. They will be kept without a category.`
          : `This category has ${plural(deleting?.usageCount ?? 0)}. They will be kept and shown as Uncategorized.`}
        confirmLabel="Delete category"
        onConfirm={async () => {
          if (!deleting) return;
          await remove.mutateAsync(deleting.id);
          toast.success("Category deleted");
          setDeleting(null);
        }}
      />
    </div>
  );
}
