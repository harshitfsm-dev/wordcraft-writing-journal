import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { AlertTriangle, Mic, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { SpeakingSessionSummary } from "@/types";
import { useCategories, useSpeakingMutations, useSpeakingSessions } from "@/hooks/useData";
import { ConfirmDialog, EmptyState, PageHeader, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { difficultyLabel, durationLabel } from "@/components/speaking/labels";
import { formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/speaking/history")({
  validateSearch: z.object({ category: z.string().optional() }),
  head: () => pageMeta("My speaking sessions", "Your past speaking practice and the feedback on each."),
  component: SpeakingHistoryPage,
});

const ALL = "all";

function SpeakingHistoryPage() {
  const { category } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const cats = useCategories("SPEAKING");
  const sessions = useSpeakingSessions(category);
  const { remove } = useSpeakingMutations();
  const [deleting, setDeleting] = useState<SpeakingSessionSummary | null>(null);

  const rows = sessions.data?.content ?? [];

  return (
    <div>
      <PageHeader
        title="My speaking sessions"
        subtitle="Look back at your practice and see how you're improving."
        actions={<Button variant="gold" asChild><Link to="/speaking"><Mic /> Practise now</Link></Button>}
      />

      <div className="mb-5 flex items-center gap-3">
        <Select value={category ?? ALL} onValueChange={(v) => navigate({ search: { category: v === ALL ? undefined : v }, replace: true })}>
          <SelectTrigger className="w-56" aria-label="Filter by category"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All categories</SelectItem>
            {(cats.data ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {sessions.data && <span className="text-sm text-muted-foreground">{sessions.data.totalElements} {sessions.data.totalElements === 1 ? "session" : "sessions"}</span>}
      </div>

      {sessions.isLoading ? <Spinner /> : rows.length === 0 ? (
        <EmptyState icon={<Mic />} title={category ? "No sessions in this category" : "No speaking sessions yet"}
          text="Pick a topic, speak for a minute or two, and your feedback will show up here."
          action={<Button asChild><Link to="/speaking"><Mic /> Start practising</Link></Button>} />
      ) : (
        <ul className="surface divide-y overflow-hidden">
          {rows.map((s) => (
            <li key={s.id} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-navy-soft/50 sm:px-6">
              <Link to="/speaking/$id" params={{ id: s.id }} className="min-w-0 flex-1 rounded-sm">
                <p className="truncate font-bold">{s.topic}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>{formatDate(s.createdAt)}</span>
                  {s.category && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.category.color || "var(--subtle)" }} />{s.category.name}
                    </span>
                  )}
                  <span>{difficultyLabel(s.difficulty)}</span>
                  <span>{durationLabel(s.durationSeconds)}</span>
                  <span>{s.wordsPerMinute} words/min</span>
                </p>
              </Link>
              <Score s={s} />
              <Button size="icon" variant="ghost" aria-label="Delete session" className="transition-opacity focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:not-focus-visible:not-group-hover:opacity-0"
                onClick={() => setDeleting(s)}><Trash2 className="text-destructive" /></Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this session?"
        description={`"${deleting?.topic ?? ""}" and its feedback will be deleted. This can't be undone.`}
        confirmLabel="Delete session"
        onConfirm={async () => {
          if (!deleting) return;
          await remove.mutateAsync(deleting.id);
          toast.success("Session deleted");
          setDeleting(null);
        }}
      />
    </div>
  );
}

function Score({ s }: { s: SpeakingSessionSummary }) {
  if (s.overallScore === null) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
        <AlertTriangle className="h-3.5 w-3.5" /> {s.analysisStatus === "FAILED" ? "Feedback failed" : "No feedback"}
      </span>
    );
  }
  return (
    <span className="text-right">
      <span className="block text-2xl font-bold">{s.overallScore.toFixed(1)}</span>
      <span className="block text-xs text-muted-foreground">out of 10</span>
    </span>
  );
}
