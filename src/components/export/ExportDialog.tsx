import { useState } from "react";
import { Archive, Download, FileText, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { Post } from "@/types";
import { exportService, type ExportFormat } from "@/services/exportService";
import { deliverFile } from "@/utils/download";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Every entry the user has. */
  posts: Post[];
  /** The entries currently shown (equals `posts` when no filter is active). */
  visible?: Post[];
}

/** Markdown backup picker: choose what to export, how to package it, and whether
 *  the AI writing feedback travels along with each entry. */
export function ExportDialog({ open, onOpenChange, posts, visible }: ExportDialogProps) {
  const shown = visible ?? posts;
  const filtered = shown.length !== posts.length;
  const [scope, setScope] = useState<"all" | "visible">("all");
  const [format, setFormat] = useState<ExportFormat>("zip");
  const [includeFeedback, setIncludeFeedback] = useState(true);
  const [busy, setBusy] = useState(false);

  const list = filtered && scope === "visible" ? shown : posts;
  const noun = list.length === 1 ? "entry" : "entries";

  async function run() {
    setBusy(true);
    try {
      const { blob, filename, count } = await exportService.exportPosts(list, { format, includeFeedback });
      await deliverFile(blob, filename);
      toast.success(`Exported ${count} ${count === 1 ? "entry" : "entries"} as Markdown`);
      onOpenChange(false);
    } catch {
      toast.error("Export failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Export your journal</DialogTitle>
          <DialogDescription>Save your writing as plain Markdown files — readable anywhere, easy to back up.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {filtered && (
            <Field label="Which entries?">
              <RadioGroup value={scope} onValueChange={(v) => setScope(v as "all" | "visible")} className="gap-2">
                <Pick value="all" checked={scope === "all"} onChange={setScope} icon={<FileText className="h-4 w-4" />}
                  title="All entries" text={`${posts.length} ${posts.length === 1 ? "entry" : "entries"}`} />
                <Pick value="visible" checked={scope === "visible"} onChange={setScope} icon={<FileText className="h-4 w-4" />}
                  title="Filtered entries" text={`${shown.length} ${shown.length === 1 ? "entry" : "entries"} matching your filters`} />
              </RadioGroup>
            </Field>
          )}

          <Field label="How should it be packaged?">
            <RadioGroup value={format} onValueChange={(v) => setFormat(v as ExportFormat)} className="gap-2">
              <Pick value="zip" checked={format === "zip"} onChange={setFormat} icon={<Archive className="h-4 w-4" />}
                title="One file per entry (.zip)" text="A folder of .md files, one for each entry" />
              <Pick value="single" checked={format === "single"} onChange={setFormat} icon={<FileText className="h-4 w-4" />}
                title="One combined file (.md)" text="Everything in a single Markdown document" />
            </RadioGroup>
          </Field>

          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-3">
            <span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-navy">
                <Sparkles className="h-4 w-4 text-gold" /> Include AI writing feedback
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Adds the improved version, new words and better sentences to each exported entry.
              </span>
            </span>
            <Switch checked={includeFeedback} onCheckedChange={(c) => setIncludeFeedback(Boolean(c))} />
          </label>

          <p className="text-xs text-muted-foreground">
            Each entry keeps its title, date, category and word count at the top of the file.
          </p>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button variant="gold" onClick={run} disabled={!list.length || busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Download />}
            Export {list.length} {noun}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-navy">{label}</p>
      {children}
    </div>
  );
}

function Pick<T extends string>({ value, checked, onChange, title, text, icon }: {
  value: T; checked: boolean; onChange: (v: T) => void; title: string; text: string; icon: React.ReactNode;
}) {
  const id = `export-${value}`;
  return (
    <Label htmlFor={id}
      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal transition ${checked ? "border-gold bg-gold-soft" : "hover:bg-secondary"}`}>
      <RadioGroupItem id={id} value={value} onClick={() => onChange(value)} />
      <span className="flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-navy">{icon}{title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>
      </span>
    </Label>
  );
}
