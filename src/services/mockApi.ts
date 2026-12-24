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
interface MockCategory { id: number; name: string; description: string | null; colour: string | null; isActive: boolean; type?: "WRITING" | "SPEAKING"; createdAt: string }
interface MockWord { id: number; word: string; meaning: string; description: string | null; sentences: string[]; sourcePostId: number | null; createdAt: string }
interface MockSession {
  id: number; topic: string; hints: string[]; difficulty: string; durationSeconds: number; categoryId: number | null;
  transcript: string; annotatedTranscript: string; metrics: Record<string, unknown>; analysisStatus: string;
  feedback: Record<string, unknown> | null; createdAt: string;
}
interface Db { nextId: number; posts: MockPost[]; categories: MockCategory[]; vocabulary: MockWord[]; speaking?: MockSession[] }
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
const mockSentences = (w: string, salt = 0) => [
  `She chose the word "${w}" with care in her letter.`,
  `It took me a week to use ${w} naturally in conversation.`,
  `The teacher wrote ${w} on the board and asked for examples.`,
  `Reading it aloud, ${w} sounded exactly right.`,
].slice(salt % 2, (salt % 2) + 3);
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
    { id: 4, name: "Cricket", description: "Mostly IPL and Test cricket", colour: "#3E9B74", isActive: true, type: "SPEAKING", createdAt: daysAgo(30) },
    { id: 5, name: "AI", description: "AI in software and everyday life", colour: "#8A6BBE", isActive: true, type: "SPEAKING", createdAt: daysAgo(30) },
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
  db.vocabulary.push(
    { id: 1, word: "serene", meaning: MEANINGS["serene"]!, description: null, sentences: ["The lake was serene at dawn, without a single ripple.", "Her serene smile calmed everyone in the waiting room.", "We spent a serene afternoon reading under the old oak tree."], sourcePostId: 1, createdAt: daysAgo(1) },
    { id: 2, word: "meticulous", meaning: "Very careful and paying close attention to every small detail.", description: "Heard it in a podcast about watchmakers.", sentences: ["He kept meticulous notes of every experiment.", "The repair needed meticulous work with tiny tools.", "She is meticulous about checking her sources before she writes."], sourcePostId: null, createdAt: daysAgo(3) },
    { id: 3, word: "resilient", meaning: "Able to recover quickly after something difficult happens.", description: null, sentences: ["Children are often more resilient than we expect.", "The town proved resilient after the flood.", "A resilient habit survives the busy weeks too."], sourcePostId: 3, createdAt: daysAgo(8) },
  );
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

/** Categories stored before categories had a type were all for writing. */
const categoryType = (c: MockCategory) => c.type ?? "WRITING";
function withUsage(db: Db, c: MockCategory) {
  const usageCount = categoryType(c) === "WRITING"
    ? db.posts.filter((p) => p.categoryIds.includes(c.id)).length
    : (db.speaking ?? []).filter((sp) => sp.categoryId === c.id).length;
  return { ...c, type: categoryType(c), usageCount };
}

const MOCK_TOPICS = [
  { topic: "Describe a place that changed the way you think", hints: ["Where it was", "What happened there", "How you're different now"] },
  { topic: "Is it better to work from home or from an office?", hints: ["Your own experience", "Focus and productivity", "Time with colleagues"] },
  { topic: "A skill you learned recently and why it mattered", hints: ["How you learned it", "What was hard", "How you use it now"] },
];
const MOCK_TOPICS_FOR = (name: string) => [
  { topic: `How has ${name} changed in the last ten years?`, hints: ["One big change", "Who it helped", "What you'd keep the same"] },
  { topic: `What would you tell a beginner about ${name}?`, hints: ["Where to start", "A common mistake", "Why it's worth it"] },
];

/** A canned transcript and feedback, so the speaking pages can be built without the AI. */
function mockSpeech() {
  const transcript = "Um, I think that T20 format have changed cricket a lot. Before, people was watching Test matches for five days, but now uh everyone want quick result. So the batsmen are more aggressive and they are hitting more sixes than before.";
  return {
    transcript,
    annotatedTranscript: "Um, I think that T20 format have changed cricket a lot. [pause 2.4s] Before, people was watching Test matches for five days, but now uh everyone want quick result. [pause 3.1s] So the batsmen are more aggressive and they are hitting more sixes than before.",
    metrics: { wordCount: 42, speakingSeconds: 24.6, wordsPerMinute: 102, pauseCount: 2, longestPauseSeconds: 3.1, fillerCount: 2, fillerWords: [{ word: "um", count: 1 }, { word: "uh", count: 1 }] },
    analysisStatus: "COMPLETED",
    feedback: {
      summary: "You gave a clear opinion and backed it with an example about batting. Work on subject–verb agreement, which slipped several times.",
      scores: { fluency: 6, grammar: 5, vocabulary: 6, relevance: 8, overall: 6.3 },
      mistakes: [
        { type: "SUBJECT_VERB_AGREEMENT", original: "T20 format have changed", corrected: "the T20 format has changed", explanation: "A singular subject takes \"has\", not \"have\"." },
        { type: "SUBJECT_VERB_AGREEMENT", original: "people was watching", corrected: "people were watching", explanation: "\"People\" is plural, so use \"were\"." },
        { type: "SUBJECT_VERB_AGREEMENT", original: "everyone want", corrected: "everyone wants", explanation: "\"Everyone\" is singular and takes a verb ending in -s." },
        { type: "ARTICLE", original: "quick result", corrected: "quick results", explanation: "Use the plural when talking about results in general." },
      ],
      repeatedPatterns: [{ mistakeType: "SUBJECT_VERB_AGREEMENT", description: "The verb often doesn't match its subject (have/has, was/were, want/wants).", occurrences: 3 }],
      tips: [
        "Before each sentence, notice whether the subject is one thing or many, and pick has/have or was/were to match.",
        "When you need a moment to think, pause silently instead of saying \"um\" or \"uh\".",
        "Add one more reason or example before moving on; it will make your answer longer and more convincing.",
      ],
      improvedVersion: "I think the T20 format has changed cricket a lot. In the past, people watched Test matches over five days, but now everyone wants quick results. As a result, batsmen are more aggressive and hit far more sixes than before.",
    },
  };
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
  if (path === "/api/auth/forgot-password" && method === "POST") return undefined as T;
  if (path === "/api/auth/reset-password" && method === "POST") {
    if (String(json?.["token"] ?? "") === "expired") return fail(400, "This reset link is invalid or has expired. Ask for a new one.");
    return undefined as T;
  }

  // Categories
  if (path === "/api/categories" && method === "GET") {
    const type = q["type"] ? String(q["type"]) : null;
    return db.categories.filter((c) => !type || categoryType(c) === type).map((c) => withUsage(db, c)) as T;
  }
  if (path === "/api/categories" && method === "POST") {
    const type = json?.["type"] === "SPEAKING" ? "SPEAKING" : "WRITING";
    const name = String(json?.["name"]);
    if (db.categories.some((c) => categoryType(c) === type && c.name.toLowerCase() === name.toLowerCase())) fail(409, `Category name '${name}' already exists`);
    const c: MockCategory = { id: db.nextId++, name, description: (json?.["description"] as string) ?? null, colour: (json?.["colour"] as string) ?? null, isActive: true, type, createdAt: now() };
    db.categories.push(c);
    return done(withUsage(db, c));
  }
  if ((m = path.match(/^\/api\/categories\/(\d+)$/))) {
    const id = Number(m[1]), c = db.categories.find((x) => x.id === id) ?? fail(404, "Category not found.");
    if (method === "PUT") {
      if (json?.["type"] && json["type"] !== categoryType(c)) fail(400, "A category's type cannot be changed");
      Object.assign(c, { name: json?.["name"], description: json?.["description"] ?? null, colour: json?.["colour"] ?? null });
      return done(withUsage(db, c));
    }
    if (method === "DELETE") {
      db.categories = db.categories.filter((x) => x.id !== id);
      db.posts.forEach((p) => { p.categoryIds = p.categoryIds.filter((x) => x !== id); });
      (db.speaking ?? []).forEach((sp) => { if (sp.categoryId === id) sp.categoryId = null; });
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
    const b = opts.json as PostBody;
    const p: MockPost = { id: db.nextId++, title: b.title, description: b.description, aiImprovedTitle: null, aiImprovedDescription: null, isPublished: !!b.isPublished, categoryIds: b.categoryIds ?? [], media: [], improvedSentences: [], wordCount: words(b.description), createdAt: now(), updatedAt: now() };
    const skip = q["analyze"] === false;
    const suggestions = skip ? [] : analyze(p);
    db.posts.push(p);
    return done({ post: toPostResponse(p), analysisStatus: skip ? "NOT_REQUESTED" : "COMPLETED", vocabularySuggestions: suggestions });
  }
  if ((m = path.match(/^\/api\/posts\/(\d+)\/analyze$/)) && method === "POST") {
    await new Promise((r) => setTimeout(r, 1500));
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
      const b = opts.json as PostBody;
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
    if (/^x+$/i.test(word)) fail(422, "No meaning found for that word.");
    await new Promise((r) => setTimeout(r, 800));
    const v: MockWord = { id: db.nextId++, word, meaning: MEANINGS[word.toLowerCase()] ?? "A word saved from your writing.", description: (json?.["description"] as string | undefined) ?? null, sentences: mockSentences(word), sourcePostId: (json?.["sourcePostId"] as number) ?? null, createdAt: now() };
    db.vocabulary.push(v);
    return done(v);
  }
  if ((m = path.match(/^\/api\/vocabulary\/(\d+)\/regenerate$/)) && method === "POST") {
    const v = db.vocabulary.find((x) => x.id === Number(m![1]));
    if (!v) fail(404, "Word not found.");
    await new Promise((r) => setTimeout(r, 800));
    v!.sentences = mockSentences(v!.word, v!.sentences.length);
    return done(v);
  }
  if ((m = path.match(/^\/api\/vocabulary\/(\d+)$/)) && method === "DELETE") {
    db.vocabulary = db.vocabulary.filter((v) => v.id !== Number(m![1]));
    return done();
  }

  // Speaking practice
  const speaking = (db.speaking ??= []);
  const withCategory = (sp: MockSession) => {
    const c = db.categories.find((x) => x.id === sp.categoryId);
    return { ...sp, category: c ? { id: c.id, name: c.name, colour: c.colour } : null };
  };
  if (path === "/api/speaking/topics" && method === "POST") {
    await new Promise((r) => setTimeout(r, 400));
    const cat = db.categories.find((c) => c.id === Number(json?.["categoryId"]));
    const avoid = (json?.["avoidTopics"] as string[] | undefined) ?? [];
    const pool = cat ? MOCK_TOPICS_FOR(cat.name) : MOCK_TOPICS;
    const t = pool.find((x) => !avoid.includes(x.topic)) ?? pool[0]!;
    return t as T;
  }
  if (path === "/api/speaking/sessions" && method === "POST") {
    await new Promise((r) => setTimeout(r, 1500));
    const form = opts.form!;
    const audio = form.get("audio");
    if (!(audio instanceof Blob) || audio.size < 2000) fail(422, "Not enough speech to analyze. Speak for at least 15 seconds and 20 words.");
    const categoryId = form.get("categoryId") ? Number(form.get("categoryId")) : null;
    const sp: MockSession = {
      id: db.nextId++, topic: String(form.get("topic")), hints: form.getAll("hints").map(String), difficulty: String(form.get("difficulty")),
      durationSeconds: Number(form.get("durationSeconds")), categoryId, createdAt: now(), ...mockSpeech(),
    };
    speaking.unshift(sp);
    return done(withCategory(sp));
  }
  if (path === "/api/speaking/sessions" && method === "GET") {
    const cat = q["categoryId"] ? Number(q["categoryId"]) : null;
    const rows = speaking.filter((sp) => cat === null || sp.categoryId === cat).map((sp) => {
      const full = withCategory(sp);
      const fb = sp.feedback as { scores?: { overall?: number } } | null;
      return {
        id: sp.id, topic: sp.topic, difficulty: sp.difficulty, durationSeconds: sp.durationSeconds, category: full.category,
        wordsPerMinute: (sp.metrics as { wordsPerMinute: number }).wordsPerMinute, overallScore: fb?.scores?.overall ?? null,
        analysisStatus: sp.analysisStatus, createdAt: sp.createdAt,
      };
    });
    return page(rows, q) as T;
  }
  if ((m = path.match(/^\/api\/speaking\/sessions\/(\d+)(\/analyze)?$/))) {
    const id = Number(m[1]), sp = speaking.find((x) => x.id === id) ?? fail(404, `Speaking session ${id} not found`);
    if (m[2] && method === "POST") { Object.assign(sp, { analysisStatus: "COMPLETED", feedback: mockSpeech().feedback }); return done(withCategory(sp)); }
    if (method === "GET") return withCategory(sp) as T;
    if (method === "DELETE") { db.speaking = speaking.filter((x) => x.id !== id); return done(); }
  }

  // Questions about the user's posts (inkwell-gen). Picks the sentence sharing the most words.
  if (path === "/api/v1/chat" && method === "POST") {
    await new Promise((r) => setTimeout(r, 900));
    const terms = String(json?.["question"] ?? "").toLowerCase().match(/[a-z]{4,}/g) ?? [];
    const best = db.posts
      .flatMap((p) => (p.description.replace(/<[^>]+>/g, " ").match(/[^.!?]+[.!?]*/g) ?? []).map((s) => ({ p, s: s.trim() })))
      .map((x) => ({ ...x, hits: terms.filter((t) => x.s.toLowerCase().includes(t)).length }))
      .sort((x, y) => y.hits - x.hits)[0];
    if (!best?.hits) return { answer: "I could not find anything about that in the posts.", sources: [] } as T;
    return {
      answer: `You wrote: "${best.s}" [post ${best.p.id}]`,
      sources: [{ post_id: best.p.id, title: best.p.title, file_name: null, score: 1, excerpt: best.p.description.replace(/<[^>]+>/g, " ").trim() }],
    } as T;
  }

  return fail(404, `Mock API has no route for ${method} ${path}.`);
}
