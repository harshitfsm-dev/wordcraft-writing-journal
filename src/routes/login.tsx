import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/context/AuthContext";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/data/seed";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Inkwell" },
      { name: "description", content: "Sign in to your Inkwell writing workspace." },
      { property: "og:title", content: "Sign in — Inkwell" },
      { property: "og:description", content: "Sign in to your Inkwell writing workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { login, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (ready && user) navigate({ to: "/dashboard" }); }, [ready, user, navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!email || !password) return setError("Please enter your email and password.");
    setLoading(true);
    try {
      await login(email, password, remember);
      toast.success("Welcome back!");
      navigate({ to: "/dashboard" });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <h1 className="text-3xl font-bold">Welcome back, writer.</h1>
      <p className="mt-2 text-muted-foreground">Sign in to continue your writing journey.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-11 bg-card" />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <button type="button" className="text-xs font-medium text-navy hover:underline" onClick={() => toast.info("Password reset is not available in this demo. Use the demo credentials below.")}>
              Forgot password?
            </button>
          </div>
          <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="h-11 bg-card" />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} /> Remember me
        </label>
        {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button type="submit" variant="gold" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />} Sign in
        </Button>
      </form>
      <button
        type="button"
        onClick={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD); }}
        className="mt-4 w-full rounded-xl border border-dashed bg-gold-soft/40 px-4 py-3 text-left text-sm transition hover:bg-gold-soft"
      >
        <span className="font-semibold text-navy">Use demo account</span>
        <span className="block text-muted-foreground">{DEMO_EMAIL} · {DEMO_PASSWORD}</span>
      </button>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to Inkwell? <Link to="/register" className="font-semibold text-navy hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  );
}
