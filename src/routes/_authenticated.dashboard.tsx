import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, FileText, Flame, Folder, PenLine, Quote, Type } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCategories, usePosts } from "@/hooks/useData";
import { CategoryBadge, EmptyState, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import { countWords, excerpt, formatDate, greeting } from "@/utils/text";
import { wordsPerDay, writingStreak } from "@/utils/stats";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageMeta("Dashboard", "Your writing stats, recent entries and daily inspiration."),
  component: Dashboard,
});

const QUOTES = [
  { q: "Writing is thinking on paper.", a: "William Zinsser" },
  { q: "You can always edit a bad page. You can't edit a blank page.", a: "Jodi Picoult" },
  { q: "Start writing, no matter what. The water does not flow until the faucet is turned on.", a: "Louis L'Amour" },
  { q: "Fill your paper with the breathings of your heart.", a: "William Wordsworth" },
];

function Dashboard() {
  const { user } = useAuth();
  const posts = usePosts();
  const cats = useCategories();
  const [range, setRange] = useState<7 | 30>(7);
  const quote = QUOTES[new Date().getDate() % QUOTES.length] ?? QUOTES[0]!;

  const stats = useMemo(() => {
    const p = posts.data ?? [];
    return {
      total: p.length,
      words: p.reduce((s, x) => s + countWords(x.content), 0),
      streak: writingStreak(p),
      recent: [...p].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
      chart: wordsPerDay(p, range),
    };
  }, [posts.data, range]);

  if (posts.isLoading || cats.isLoading) return <Spinner label="Loading your workspace…" />;
  const catMap = new Map((cats.data ?? []).map((c) => [c.id, c]));

  const cards = [
    { label: "Total Posts", value: stats.total, icon: FileText },
    { label: "Words Written", value: stats.words.toLocaleString(), icon: Type },
    { label: "Categories", value: cats.data?.length ?? 0, icon: Folder },
    { label: "Writing Streak", value: `${stats.streak} day${stats.streak === 1 ? "" : "s"}`, icon: Flame, gold: true },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">{greeting()}, {user?.name.split(" ")[0]}</h1>
          <p className="mt-1.5 text-muted-foreground">Every word you write makes you a better writer.</p>
        </div>
        <Button variant="gold" size="lg" asChild><Link to="/new"><PenLine /> Write a new entry</Link></Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, gold }) => (
          <div key={label} className={cn("surface p-5 transition hover:shadow-lift", gold && "border-gold/40 bg-gold-soft/40")}>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{label}</span>
              <span className={cn("rounded-lg p-2", gold ? "bg-gold text-gold-foreground" : "bg-secondary text-navy")}><Icon className="h-4 w-4" /></span>
            </div>
            <p className="mt-3 text-2xl font-bold text-navy sm:text-3xl">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="surface p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Words written</h2>
            <div className="flex rounded-lg bg-secondary p-1 text-xs">
              {([7, 30] as const).map((r) => (
                <button key={r} onClick={() => setRange(r)} className={cn("rounded-md px-3 py-1 font-medium", range === r ? "bg-card text-navy shadow-soft" : "text-muted-foreground")}>
                  {r} days
                </button>
              ))}
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.chart} margin={{ left: -20, right: 8 }}>
                <defs>
                  <linearGradient id="gw" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--gold)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" interval={range === 30 ? 4 : 0} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--border)" }} />
                <Area type="monotone" dataKey="words" stroke="var(--gold)" strokeWidth={2.5} fill="url(#gw)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <div className="relative overflow-hidden rounded-2xl bg-navy p-6">
            <Quote className="h-6 w-6 text-gold" />
            <p className="mt-3 font-serif text-xl leading-snug text-navy-foreground">{quote.q}</p>
            <p className="mt-3 text-sm text-sidebar-foreground">— {quote.a}</p>
          </div>
          <div className="surface space-y-1 p-3">
            {[
              { to: "/new", label: "Write a new entry", icon: PenLine },
              { to: "/posts", label: "View all posts", icon: FileText },
              { to: "/categories", label: "Manage categories", icon: Folder },
            ].map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-navy hover:bg-secondary">
                <Icon className="h-4 w-4 text-gold" /> {label}
                <ArrowRight className="ml-auto h-4 w-4 opacity-0 transition group-hover:opacity-100" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent writing</h2>
          <Link to="/posts" className="text-sm font-medium text-navy hover:underline">See all</Link>
        </div>
        {stats.recent.length === 0 ? (
          <EmptyState icon={<PenLine />} title="No entries yet" text="Your next great thought starts here." action={<Button variant="gold" asChild><Link to="/new">Write your first entry</Link></Button>} />
        ) : (
          <div className="surface divide-y">
            {stats.recent.map((p) => (
              <Link key={p.id} to="/posts/$id" params={{ id: p.id }} className="block p-5 transition hover:bg-secondary/50">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <CategoryBadge category={p.categoryId ? catMap.get(p.categoryId) : null} />
                  <span>{formatDate(p.createdAt)}</span>·<span>{countWords(p.content)} words</span>
                </div>
                <h3 className="mt-2 font-semibold">{p.title}</h3>
                <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{excerpt(p.content, 140)}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
