import type { RequestOptions } from "./apiClient";
import { ApiRequestError } from "./apiClient";

/**
 * In-browser stand-in for the Daymark API, used when `VITE_USE_MOCK=true`. It answers the same
 * routes and response shapes as the real API, keeps its data in localStorage, and accepts any
 * email and password. Nothing here is loaded for a real backend beyond this module's code.
 */
const STORE_KEY = "inkwell.mock";
const hasWindow = () => typeof window !== "undefined";

interface Media { id: number; fileName: string; contentType: string; fileSize: number; url: string }
interface Sentence { original: string; improved: string }
interface MockPost {
  id: number; title: string; description: string; aiImprovedTitle: string | null; aiImprovedDescription: string | null;
  isPublished: boolean; categoryIds: number[]; media: Media[]; improvedSentences: Sentence[]; wordCount: number;
  createdAt: string; updatedAt: string;
}
interface MockCategory { id: number; name: string; description: string | null; colour: string | null; isActive: boolean; createdAt: string }
interface MockWord { id: number; word: string; meaning: string; description: string | null; sentences: string[]; sourcePostId: number | null; createdAt: string }
interface Db { nextId: number; posts: MockPost[]; categories: MockCategory[]; vocabulary: MockWord[] }
type Suggestion = { actualWord: string; suggestedWord: string };

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
/** An unsigned JWT-shaped string; the app only reads its claims. */
export function mockToken(email = "maya@example.com"): string {
  return `${b64({ alg: "none" })}.${b64({ sub: "1", email, exp: Math.floor(Date.now() / 1000) + 3600 })}.mock`;
}

const THESAURUS: Record<string, string> = {
  good: "excellent", bad: "dreadful", big: "enormous", small: "minuscule", happy: "elated", sad: "melancholy",
  nice: "delightful", very: "remarkably", walked: "strolled", said: "remarked", looked: "gazed", beautiful: "breathtaking",
  calm: "serene", quiet: "tranquil", tired: "weary", cold: "frigid", old: "ancient", fast: "swift",
};
const MEANINGS: Record<string, string> = {
  excellent: "Extremely good; of outstanding quality.", dreadful: "Causing great suffering or fear; very bad.",
  enormous: "Very large in size or quantity.", minuscule: "Extremely small; tiny.", elated: "Very happy and excited.",
  melancholy: "A pensive, long-lasting sadness.", delightful: "Causing great pleasure.", remarkably: "In a way that is worthy of attention.",
  strolled: "Walked in a slow, relaxed way.", remarked: "Said something as a comment.", gazed: "Looked steadily and intently.",
  breathtaking: "Astonishing or awe-inspiring in beauty.", serene: "Calm, peaceful and untroubled.", tranquil: "Free from disturbance; still.",
  weary: "Feeling tired, especially after effort.", frigid: "Very cold.", ancient: "Belonging to the very distant past.", swift: "Happening quickly.",
};

const now = () => new Date().toISOString().slice(0, 19);
const daysAgo = (d: number) => new Date(Date.now() - d * 864e5).toISOString().slice(0, 19);
const words = (html: string) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

function seed(): Db {
  const cats: MockCategory[] = [
    { id: 1, name: "Daily life", description: "Ordinary days worth remembering", colour: "#D9A62E", isActive: true, createdAt: daysAgo(30) },
    { id: 2, name: "Travel", description: "Places and the walks between them", colour: "#3B82F6", isActive: true, createdAt: daysAgo(30) },
    { id: 3, name: "Reflections", description: "Thinking on paper", colour: "#10B981", isActive: true, createdAt: daysAgo(30) },
  ];
  const mk = (id: number, title: string, description: string, categoryIds: number[], ago: number, published = false): MockPost => ({
    id, title, description, aiImprovedTitle: null, aiImprovedDescription: null, isPublished: published, categoryIds, media: [],
    improvedSentences: [], wordCount: words(description), createdAt: daysAgo(ago), updatedAt: daysAgo(ago),
  });
  const posts = [
    mk(1, "A very good morning", "<p>I walked to the lake before sunrise. The water was calm and the air was cold. It was a nice start to a good day.</p>", [1], 1),
    mk(2, "Notes from the night train", "<p>The old train was quiet and the window showed a small town. I looked at the lights for a long time and felt happy.</p>", [2], 4),
    mk(3, "On writing every day", "<p>Writing is a big habit to build. Some days I feel tired and the words come slowly, but I said I would keep going.</p>", [3], 9, true),
  ];
  const db: Db = { nextId: 100, posts, categories: cats, vocabulary: [] };
  analyze(db.posts[0]!);
  db.vocabulary.push({ id: 1, word: "serene", meaning: MEANINGS["serene"]!, description: null, sentences: ["The lake was serene at dawn."], sourcePostId: 1, createdAt: daysAgo(1) });
  return db;
}

let memory: Db | null = null;
function load(): Db {
  if (memory) return memory;
  if (hasWindow()) {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return (memory = JSON.parse(raw) as Db);
    } catch { /* fall through to a fresh seed */ }
  }
  memory = seed();
  persist();
  return memory;
}
function persist() {
  if (hasWindow() && memory) localStorage.setItem(STORE_KEY, JSON.stringify(memory));
}

/** Fake "AI" analysis: swaps plain words for richer ones and records each changed sentence. */
function analyze(p: MockPost): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const improve = (text: string) =>
    text.replace(/\b[A-Za-z]+\b/g, (w) => {
      const better = THESAURUS[w.toLowerCase()];
      if (!better) return w;
      if (!suggestions.some((s) => s.actualWord === w.toLowerCase())) suggestions.push({ actualWord: w.toLowerCase(), suggestedWord: better });
      return w[0] === w[0]!.toUpperCase() ? better[0]!.toUpperCase() + better.slice(1) : better;
    });
  p.aiImprovedTitle = improve(p.title);
  p.aiImprovedDescription = improve(p.description);
  const plain = p.description.replace(/<[^>]+>/g, " ");
  p.improvedSentences = (plain.match(/[^.!?]+[.!?]*/g) ?? []).map((s) => s.trim()).filter(Boolean)
    .map((original) => ({ original, improved: improve(original) })).filter((s) => s.original !== s.improved);
  p.updatedAt = now();
  return suggestions;
}

const toPostResponse = (p: MockPost) => {
  const { categoryIds, ...rest } = p;
  return { ...rest, categories: categoryIds.map((id) => ({ id })) };
};
const fail = (status: number, message: string): never => { throw new ApiRequestError(message, status); };
const page = <T,>(all: T[], q: RequestOptions["query"]) => {
  const size = Number(q?.["size"] ?? 20), n = Number(q?.["page"] ?? 0);
  return { content: all.slice(n * size, (n + 1) * size), page: n, size, totalElements: all.length, totalPages: Math.max(1, Math.ceil(all.length / size)) };
};
const readFile = (f: File) => new Promise<string>((resolve) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.readAsDataURL(f); });

interface PostBody { title: string; description: string; categoryIds: number[]; isPublished: boolean }

export async function mockRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const method = opts.method ?? "GET";
  const db = load();
  const q = opts.query ?? {};
  const json = opts.json as Record<string, unknown> | undefined;
  const done = (v?: unknown) => { persist(); return v as T; };
  let m: RegExpMatchArray | null;

  // Auth
  if (path === "/api/auth/login" && method === "POST") return { accessToken: mockToken(String(json?.["email"] ?? "maya@example.com")), tokenType: "Bearer", expiresIn: 3600 } as T;
  if (path === "/api/auth/register" && method === "POST") return { id: 1, name: String(json?.["name"] ?? ""), email: String(json?.["email"] ?? "") } as T;
  if (path === "/api/auth/logout") return undefined as T;

  // Categories
  if (path === "/api/categories" && method === "GET") return db.categories as T;
  if (path === "/api/categories" && method === "POST") {
    const c: MockCategory = { id: db.nextId++, name: String(json?.["name"]), description: (json?.["description"] as string) ?? null, colour: (json?.["colour"] as string) ?? null, isActive: true, createdAt: now() };
    db.categories.push(c);
    return done(c);
  }
  if ((m = path.match(/^\/api\/categories\/(\d+)$/))) {
    const id = Number(m[1]), c = db.categories.find((x) => x.id === id) ?? fail(404, "Category not found.");
    if (method === "PUT") { Object.assign(c, { name: json?.["name"], description: json?.["description"] ?? null, colour: json?.["colour"] ?? null }); return done(c); }
    if (method === "DELETE") {
      db.categories = db.categories.filter((x) => x.id !== id);
      db.posts.forEach((p) => { p.categoryIds = p.categoryIds.filter((x) => x !== id); });
      return done();
    }
  }

  // Posts
  if (path === "/api/posts" && method === "GET") {
    const term = String(q["q"] ?? "").toLowerCase();
    const cats = ([] as unknown[]).concat(q["categoryId"] ?? []).map(Number);
    const from = q["createdFrom"] ? String(q["createdFrom"]) : "", to = q["createdTo"] ? String(q["createdTo"]) : "";
    const key = (String(q["sort"] ?? "createdAt")) as "createdAt" | "updatedAt" | "wordCount", dir = q["order"] === "asc" ? 1 : -1;
    const rows = db.posts
      .filter((p) => !term || `${p.title} ${p.description}`.toLowerCase().includes(term))
      .filter((p) => !cats.length || p.categoryIds.some((c) => cats.includes(c)))
      .filter((p) => (!from || p.createdAt.slice(0, 10) >= from) && (!to || p.createdAt.slice(0, 10) <= to))
      .sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * dir);
    const res = page(rows.map(toPostResponse), q);
    return res as T;
  }
  if (path === "/api/posts" && method === "POST") {
    const b = json as unknown as PostBody;
    const p: MockPost = { id: db.nextId++, title: b.title, description: b.description, aiImprovedTitle: null, aiImprovedDescription: null, isPublished: !!b.isPublished, categoryIds: b.categoryIds ?? [], media: [], improvedSentences: [], wordCount: words(b.description), createdAt: now(), updatedAt: now() };
    const skip = q["analyze"] === false;
    const suggestions = skip ? [] : analyze(p);
    db.posts.push(p);
    return done({ post: toPostResponse(p), analysisStatus: skip ? "NOT_REQUESTED" : "COMPLETED", vocabularySuggestions: suggestions });
  }
  if ((m = path.match(/^\/api\/posts\/(\d+)\/analyze$/)) && method === "POST") {
    const p = db.posts.find((x) => x.id === Number(m![1])) ?? fail(404, "Post not found.");
    const suggestions = analyze(p);
    return done({ post: toPostResponse(p), analysisStatus: "COMPLETED", vocabularySuggestions: suggestions });
  }
  if ((m = path.match(/^\/api\/posts\/(\d+)\/media$/)) && method === "POST") {
    const p = db.posts.find((x) => x.id === Number(m![1])) ?? fail(404, "Post not found.");
    const added: Media[] = [];
    for (const f of opts.form?.getAll("files") ?? []) {
      if (typeof f === "string") continue;
      added.push({ id: db.nextId++, fileName: f.name, contentType: f.type, fileSize: f.size, url: await readFile(f) });
    }
    p.media.push(...added);
    return done(added);
  }
  if ((m = path.match(/^\/api\/posts\/(\d+)\/media\/(\d+)$/)) && method === "DELETE") {
    const p = db.posts.find((x) => x.id === Number(m![1])) ?? fail(404, "Post not found.");
    p.media = p.media.filter((x) => x.id !== Number(m![2]));
    return done();
  }
  if ((m = path.match(/^\/api\/posts\/(\d+)$/))) {
    const id = Number(m[1]), p = db.posts.find((x) => x.id === id) ?? fail(404, "Post not found.");
    if (method === "GET") return toPostResponse(p) as T;
    if (method === "PUT") {
      const b = json as unknown as PostBody;
      Object.assign(p, { title: b.title, description: b.description, categoryIds: b.categoryIds ?? [], isPublished: !!b.isPublished, wordCount: words(b.description), updatedAt: now() });
      return done(toPostResponse(p));
    }
    if (method === "DELETE") { db.posts = db.posts.filter((x) => x.id !== id); return done(); }
  }

  // Vocabulary
  if (path === "/api/vocabulary" && method === "GET") return page(db.vocabulary, q) as T;
  if (path === "/api/vocabulary" && method === "POST") {
    const word = String(json?.["word"] ?? "").trim();
    if (db.vocabulary.some((v) => v.word.toLowerCase() === word.toLowerCase())) fail(409, "That word is already saved.");
    const v: MockWord = { id: db.nextId++, word, meaning: MEANINGS[word.toLowerCase()] ?? "A word saved from your writing.", description: null, sentences: [`She chose the word "${word}" with care.`], sourcePostId: (json?.["sourcePostId"] as number) ?? null, createdAt: now() };
    db.vocabulary.push(v);
    return done(v);
  }
  if ((m = path.match(/^\/api\/vocabulary\/(\d+)$/)) && method === "DELETE") {
    db.vocabulary = db.vocabulary.filter((v) => v.id !== Number(m![1]));
    return done();
  }

  return fail(404, `Mock API has no route for ${method} ${path}.`);
}
