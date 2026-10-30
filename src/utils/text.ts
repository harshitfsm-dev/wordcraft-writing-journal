export function stripHtml(html: string): string {
  return html
    .replace(/<\/(p|h[1-6]|li|blockquote)>/g, "$& ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(html: string): number {
  const t = stripHtml(html);
  return t ? t.split(/\s+/).length : 0;
}

export function readingTime(words: number): string {
  return `${Math.max(1, Math.round(words / 220))} min read`;
}

export function excerpt(html: string, len = 160): string {
  const t = stripHtml(html);
  return t.length > len ? t.slice(0, len).trimEnd() + "…" : t;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));

export function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
