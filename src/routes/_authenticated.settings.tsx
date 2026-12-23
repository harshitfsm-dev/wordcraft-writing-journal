import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { usePosts } from "@/hooks/useData";
import { ExportDialog } from "@/components/export/ExportDialog";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => pageMeta("Settings", "Your Inkwell account."),
  component: Settings,
});

function Settings() {
  const { user } = useAuth();
  const posts = usePosts();
  const [exporting, setExporting] = useState(false);
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" subtitle="Your account and workspace." />
      <div className="surface divide-y">
        <Row label="Name" value={user?.name} />
        <Row label="Email" value={user?.email} />
      </div>

      <div className="surface mt-6 p-6">
        <h2 className="text-xl font-bold">Back up your writing</h2>
        <p className="mt-1 text-sm text-muted-foreground">Download every entry as Markdown files you can keep, move, or open anywhere.</p>
        <Button variant="outline" className="mt-4" onClick={() => setExporting(true)} disabled={!posts.data?.length}>
          <Download /> Export as Markdown
        </Button>
      </div>

      <ExportDialog open={exporting} onOpenChange={setExporting} posts={posts.data ?? []} />
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | undefined }) {
  return (
    <div className="flex items-center justify-between gap-4 p-5 sm:px-6">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}
