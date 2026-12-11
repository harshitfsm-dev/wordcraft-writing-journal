import type { Post } from "@/types";
import { countWords } from "./text";

/** The date as yyyy-MM-dd in the local time zone (toISOString would give the UTC date). */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Consecutive days (ending today, or yesterday) with at least one post. */
export function writingStreak(posts: Post[], now = new Date()): number {
  const days = new Set(posts.map((p) => dayKey(new Date(p.createdAt))));
  const d = new Date(now);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function wordsPerDay(posts: Post[], days: number, now = new Date()) {
  const out: { day: string; label: string; words: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    out.push({ day: dayKey(d), label: d.toLocaleDateString("en-US", days > 7 ? { month: "short", day: "numeric" } : { weekday: "short" }), words: 0 });
  }
  const idx = new Map(out.map((o, i) => [o.day, i]));
  for (const p of posts) {
    const i = idx.get(dayKey(new Date(p.createdAt)));
    if (i !== undefined) out[i]!.words += countWords(p.content);
  }
  return out;
}
