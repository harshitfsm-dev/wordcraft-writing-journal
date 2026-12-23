import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Category, CategoryType } from "@/types";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCategoryMutations } from "@/hooks/useData";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS = ["#D9A62E", "#3B6EA8", "#3E9B74", "#C2554D", "#8A6BBE", "#2F8F9D", "#D97B2E", "#101B35"];

export function CategoryFormDialog({
  open, onOpenChange, category, onSaved, type = "WRITING",
}: {
  open: boolean; onOpenChange: (o: boolean) => void; category?: Category | null; onSaved?: (c: Category) => void;
  /** The type a new category gets. An existing category keeps its own. */
  type?: CategoryType;
}) {
  const { create, update } = useCategoryMutations();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<string>("#D9A62E");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setName(category?.name ?? "");
      setDescription(category?.description ?? "");
      setColor(category?.color ?? CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)] ?? "#D9A62E");
      setError("");
    }
  }, [open, category]);

  const saving = create.isPending || update.isPending;
  const speaking = (category?.type ?? type) === "SPEAKING";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Category name is required.");
    try {
      const input = { name, description, color, type: category?.type ?? type };
      const saved = category ? await update.mutateAsync({ id: category.id, input }) : await create.mutateAsync(input);
      toast.success(category ? "Category updated" : "Category created");
      onSaved?.(saved);
      onOpenChange(false);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{category ? "Edit category" : speaking ? "New speaking category" : "New category"}</DialogTitle>
            <DialogDescription>
              {speaking ? "A subject to practise speaking about. Topics will be generated about it." : "Group related entries together."}
            </DialogDescription>
          </DialogHeader>
          <div className="my-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category name</Label>
              <Input id="cat-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={speaking ? "e.g. Cricket" : "e.g. Travel"} />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Description <span className="text-subtle">(optional)</span></Label>
              <Textarea id="cat-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
                placeholder={speaking ? "Narrow it down for better topics, e.g. \"Mostly IPL and Test cricket\"" : "What will you write about here?"} />
            </div>
            <div className="space-y-1.5">
              <Label>Color</Label>
              <div className="flex flex-wrap items-center gap-2">
                {CATEGORY_COLORS.map((c) => (
                  <button type="button" key={c} aria-pressed={color === c} aria-label={`Color ${c}`} onClick={() => setColor(c)}
                    className={cn("h-9 w-9 rounded-full ring-offset-2 ring-offset-card transition", color === c && "ring-2 ring-foreground")}
                    style={{ backgroundColor: c }} />
                ))}
                <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border" title="Custom color">
                  <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="absolute -inset-2 h-12 w-12 cursor-pointer" />
                </label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="gold" disabled={saving}>{saving && <Loader2 className="animate-spin" />} Save Category</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
