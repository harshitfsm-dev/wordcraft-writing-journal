import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/services/authService";
import { ApiRequestError } from "@/services/apiClient";
import { session } from "@/utils/session";

const searchSchema = z.object({ token: z.string().optional() });

const formSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters.").max(72, "Password must be at most 72 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match.", path: ["confirm"] });

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({ meta: [{ title: "Choose a new password — Inkwell" }, { name: "robots", content: "noindex" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [error, setError] = useState("");
  const [linkInvalid, setLinkInvalid] = useState(!token);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const parsed = formSchema.safeParse(form);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check the form.");
    if (!token) return setLinkInvalid(true);
    setLoading(true);
    try {
      await authService.resetPassword(token, form.password);
      // The server signed the account out everywhere, so forget any session in this browser too.
      session.clear();
      toast.success("Password changed. Sign in with your new password.");
      navigate({ to: "/login" });
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 400 && /link/i.test(err.message)) setLinkInvalid(true);
      else setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (linkInvalid) {
    return (
      <AuthShell>
        <h1 className="text-3xl font-semibold">This link doesn't work</h1>
        <p className="mt-3 text-muted-foreground">
          Reset links work once and expire after 30 minutes. Asking for a new link also cancels older ones.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Button asChild variant="gold" size="lg"><Link to="/forgot-password">Get a new link</Link></Button>
          <Link to="/login" className="text-center text-sm font-semibold text-navy underline-offset-4 hover:underline">Back to sign in</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1 className="text-3xl font-semibold">Choose a new password</h1>
      <p className="mt-2 text-muted-foreground">You'll be signed out on every device, then you can sign in with the new one.</p>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input id="password" type="password" autoComplete="new-password" autoFocus value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" className="h-11 bg-card" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input id="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} className="h-11 bg-card" />
        </div>
        {error && <p role="alert" className="rounded-lg bg-destructive/8 px-3.5 py-2.5 text-sm font-medium text-destructive">{error}</p>}
        <Button type="submit" variant="gold" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />} Set new password
        </Button>
      </form>
    </AuthShell>
  );
}
