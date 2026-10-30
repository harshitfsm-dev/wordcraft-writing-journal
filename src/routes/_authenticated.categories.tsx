import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Folder, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Category } from "@/types";
import type { DeleteMode } from "@/services/categoryService";
import { useCategories, useCategoryMutations, usePosts } from "@/hooks/useData";
import { ConfirmDialog, EmptyState, PageHeader, Spinner } from "@/components/common";
import { CategoryFormDialog } from "@/components/categories/CategoryFormDialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/categories")({
  head: () => pageMeta("Categories", "Create and organize the categories for your writing."),
  component: CategoriesPage,
});

function CategoriesPage() {
  const cats = useCategories();
  const posts = usePosts();
  const { remove } = useCategoryMutations();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [mode, setMode] = useState<DeleteMode>("uncategorize");

  if (cats.isLoading || posts.isLoading) return <Spinner />;
  const count = (id: string) => (posts.data ?? []).filter((p) => p.categoryId === id).length;

  return (
    <div>
      <PageHeader
        title="Categories"
        subtitle="Shape your writing into themes that matter to you."
        actions={<Button variant="gold" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> New category</Button>}
      />
      {cats.data?.length === 0 ? (
        <EmptyState icon={<Folder />} title="No categories yet" text="Create your first category to start organizing your entries."
          action={<Button variant="gold" onClick={() => setFormOpen(true)}><Plus /> Create category</Button>} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cats.data?.map((c) => (
            <div key={c.id} className="surface group relative overflow-hidden p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: c.color }} />
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: `${c.color}22`, color: c.color }}><Folder className="h-5 w-5" /></span>
                <div className="flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setEditing(c); setFormOpen(true); }}><Pencil /></Button>
                  <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => { setMode("uncategorize"); setDeleting(c); }}><Trash2 className="text-destructive" /></Button>
                </div>
              </div>
              <h3 className="mt-4 text-lg font-semibold">{c.name}</h3>
              <p className="mt-1 line-clamp-2 min-h-10 text-sm text-muted-foreground">{c.description || "No description"}</p>
              <div className="mt-5 flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
                <Link to="/posts" search={{ category: c.id }} className="font-semibold text-navy hover:underline">{count(c.id)} posts</Link>
                <span>Created {formatDate(c.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <CategoryFormDialog open={formOpen} onOpenChange={setFormOpen} category={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.name}"?`}
        description={`This category has ${deleting ? count(deleting.id) : 0} posts. What should happen to them?`}
        confirmLabel="Delete category"
        onConfirm={async () => {
          if (!deleting) return;
          await remove.mutateAsync({ id: deleting.id, mode });
          toast.success("Category deleted");
          setDeleting(null);
        }}
      >
        <RadioGroup value={mode} onValueChange={(v) => setMode(v as DeleteMode)} className="space-y-2">
          <Label className="flex items-center gap-3 rounded-lg border p-3 font-normal"><RadioGroupItem value="uncategorize" /> Keep posts as Uncategorized</Label>
          <Label className="flex items-center gap-3 rounded-lg border p-3 font-normal"><RadioGroupItem value="delete-posts" /> Delete the posts too</Label>
        </RadioGroup>
      </ConfirmDialog>
    </div>
  );
}
