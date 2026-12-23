import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, FileText, Flame, Folder, PenLine, Quote, Type } from "lucide-react";
import { useCategories, usePosts } from "@/hooks/useData";
import { CategoryBadge, EmptyState, Spinner } from "@/components/common";
import { Button } from "@/components/ui/button";
import { countWords, excerpt, formatDate } from "@/utils/text";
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
    { label: "Total posts", value: stats.total, icon: FileText },
    { label: "Words written", value: stats.words.toLocaleString(), icon: Type },
    { label: "Categories", value: cats.data?.length ?? 0, icon: Folder },
    { label: "Writing streak", value: `${stats.streak} day${stats.streak === 1 ? "" : "s"}`, icon: Flame },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Dashboard</h1>
          <p className="mt-2 text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <Button variant="gold" size="lg" asChild><Link to="/new"><PenLine /> Write a new entry</Link></Button>
      </div>

      {/* One panel split by hairlines: the gaps show the border colour behind the cells. */}
      <div className="surface grid grid-cols-2 gap-px overflow-hidden bg-border lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-card p-5 sm:p-6">
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="h-4 w-4 shrink-0 text-navy" />{label}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="surface p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">Words written</h2>
            <div className="flex rounded-lg bg-secondary p-1 text-sm">
              {([7, 30] as const).map((r) => (
                <button key={r} aria-pressed={range === r} onClick={() => setRange(r)} className={cn("rounded-sm px-3 py-1.5 font-semibold transition-colors", range === r ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground")}>
                  {r} days
                </button>
              ))}
            </div>
          </div>
          <div className="h-56 lg:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.chart} margin={{ left: -20, right: 16, top: 8 }}>
                <defs>
                  <linearGradient id="gw" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--navy)" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="var(--navy)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" interval={range === 30 ? 4 : 0} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: "var(--radius)", border: "1px solid var(--border)", boxShadow: "var(--shadow-lift-v)" }} labelStyle={{ fontWeight: 600 }} itemStyle={{ color: "var(--foreground)" }} />
                <Area type="monotone" dataKey="words" stroke="var(--navy)" strokeWidth={2.5} fill="url(#gw)" activeDot={{ r: 6, fill: "var(--gold)", stroke: "var(--navy)", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <div className="on-navy rounded-2xl p-6">
            <Quote className="h-6 w-6 text-sidebar-foreground" />
            <p className="mt-4 text-pretty text-2xl font-bold leading-snug tracking-tight">{quote.q}</p>
            <p className="mt-3 text-sm text-sidebar-foreground">— {quote.a}</p>
          </div>
          <div className="surface space-y-1 p-3">
            {[
              { to: "/new", label: "Write a new entry", icon: PenLine },
              { to: "/posts", label: "View all posts", icon: FileText },
              { to: "/categories", label: "Manage categories", icon: Folder },
            ].map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className="group flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold transition-colors hover:bg-navy-soft">
                <Icon className="h-4 w-4 text-navy" /> {label}
                <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Recent writing</h2>
          <Link to="/posts" className="text-sm font-semibold text-navy underline-offset-4 hover:underline">See all</Link>
        </div>
        {stats.recent.length === 0 ? (
          <EmptyState icon={<PenLine />} title="No entries yet" text="Your next great thought starts here." action={<Button asChild><Link to="/new">Write your first entry</Link></Button>} />
        ) : (
          <div className="surface divide-y overflow-hidden">
            {stats.recent.map((p) => (
              <Link key={p.id} to="/posts/$id" params={{ id: p.id }} className="block p-5 -outline-offset-2 transition-colors hover:bg-navy-soft/50 sm:px-6">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <CategoryBadge category={p.categoryId ? catMap.get(p.categoryId) : null} />
                  <span>{formatDate(p.createdAt)}</span>·<span>{countWords(p.content)} words</span>
                </div>
                <h3 className="mt-2.5 text-lg font-bold">{p.title}</h3>
                <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{excerpt(p.content, 140)}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
