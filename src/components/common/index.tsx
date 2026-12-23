import type { ReactNode } from "react";
import { Feather, Loader2 } from "lucide-react";
import type { Category, Post } from "@/types";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark light={light} />
      <span className={cn("text-xl font-bold tracking-tight", light ? "text-navy-foreground" : "text-foreground")}>Inkwell</span>
    </div>
  );
}

export function LogoMark({ light = false }: { light?: boolean }) {
  return (
    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gold", light ? "bg-navy-2" : "bg-navy")}>
      <Feather className="h-5 w-5" />
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-pretty text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-muted-foreground">
      <Loader2 className="h-8 w-8 animate-spin text-navy" />
      {label ? <span className="text-sm font-medium">{label}</span> : <span className="sr-only">Loading</span>}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="surface flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-navy-soft text-navy">{icon}</div>
      <h2 className="text-xl font-bold">{title}</h2>
      {text && <p className="mt-2 max-w-sm text-pretty text-muted-foreground">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function CategoryBadge({ category }: { category?: Category | null | undefined }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm border bg-card px-2.5 py-1 text-xs font-medium text-foreground">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: category?.color ?? "var(--subtle)" }} />
      {category?.name ?? "Uncategorized"}
    </span>
  );
}

export function StatusBadge({ post: { status, isPublished, feedbackOutdated: outdated } }: { post: Pick<Post, "status" | "isPublished" | "feedbackOutdated"> }) {
  if (status === "draft") return <span className="rounded-sm bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">{isPublished ? "No feedback yet" : "Draft"}</span>;
  return (
    <span className={cn("rounded-sm px-2.5 py-1 text-xs font-medium", outdated ? "bg-gold-soft text-gold-foreground" : "bg-navy-soft text-navy")}>
      {outdated ? "Edited since feedback" : "Feedback ready"}
    </span>
  );
}

export function ConfirmDialog({
  open, onOpenChange, title, description, confirmLabel = "Delete", onConfirm, children,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string;
  confirmLabel?: string; onConfirm: () => void; children?: ReactNode;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
