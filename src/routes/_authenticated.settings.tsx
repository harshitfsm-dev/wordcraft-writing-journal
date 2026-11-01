import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/utils/text";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => pageMeta("Settings", "Your Inkwell account."),
  component: Settings,
});

function Settings() {
  const { user } = useAuth();
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" subtitle="Your account and workspace." />
      <div className="surface divide-y">
        <Row label="Name" value={user?.name} />
        <Row label="Email" value={user?.email} />
        <Row label="Member since" value={user ? formatDate(user.createdAt) : ""} />
      </div>
      <div className="surface mt-6 p-6">
        <h2 className="font-semibold">Reset demo data</h2>
        <p className="mt-1 text-sm text-muted-foreground">Restore the original sample posts and categories. Your own changes will be lost.</p>
        <Button variant="destructive" className="mt-4" onClick={() => {
          localStorage.removeItem("inkwell.seeded.v1");
          toast.success("Demo data reset");
          setTimeout(() => window.location.assign("/login"), 500);
          ["inkwell.session"].forEach((k) => localStorage.removeItem(k));
        }}>Reset demo data</Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | undefined }) {
  return (
    <div className="flex items-center justify-between p-5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-navy">{value}</span>
    </div>
  );
}
