import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { z } from "zod";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/services/authService";

const searchSchema = z.object({ email: z.string().optional() });

export const Route = createFileRoute("/forgot-password")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({ meta: [{ title: "Reset your password — Inkwell" }, { name: "robots", content: "noindex" }] }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const search = Route.useSearch();
  const [email, setEmail] = useState(search.email ?? "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const clean = email.trim();
    if (!z.string().email().safeParse(clean).success) return setError("Enter the email you signed up with.");
    setLoading(true);
    try {
      await authService.requestPasswordReset(clean);
      setSentTo(clean);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <AuthShell>
        <MailCheck className="size-10 text-navy" aria-hidden />
        <h1 className="mt-4 text-3xl font-semibold">Check your email</h1>
        <p className="mt-3 text-muted-foreground">
          If <span className="font-medium text-foreground">{sentTo}</span> has an Inkwell account, we've sent it a link to reset your
          password. The link works for 30 minutes.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">Nothing there? Check your spam folder, or wait a minute and send it again.</p>
        <div className="mt-8 flex flex-col gap-3">
          <Button variant="outline" size="lg" onClick={() => setSentTo(null)}>Send it again</Button>
          <Link to="/login" className="text-center text-sm font-semibold text-navy underline-offset-4 hover:underline">Back to sign in</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1 className="text-3xl font-semibold">Forgot your password?</h1>
      <p className="mt-2 text-muted-foreground">Enter your email and we'll send you a link to choose a new one.</p>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-11 bg-card" />
        </div>
        {error && <p role="alert" className="rounded-lg bg-destructive/8 px-3.5 py-2.5 text-sm font-medium text-destructive">{error}</p>}
        <Button type="submit" variant="gold" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />} Send reset link
        </Button>
      </form>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Remembered it? <Link to="/login" className="font-semibold text-navy underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
