import type { Category, Post, SavedWord, User, WritingFeedback } from "@/types";
import { buildSeed, buildVocabSeed } from "@/data/seed";

const KEYS = {
  users: "inkwell.users",
  categories: "inkwell.categories",
  posts: "inkwell.posts",
  feedback: "inkwell.feedback",
  session: "inkwell.session",
  vocab: "inkwell.vocab",
  seeded: "inkwell.seeded.v1",
  vocabSeeded: "inkwell.seeded.vocab.v1",
} as const;

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function ensureSeed() {
  if (typeof window === "undefined") return;
  // Older browsers seeded before vocabulary existed get sample words once.
  if (!localStorage.getItem(KEYS.vocabSeeded)) {
    const existing = read<SavedWord[]>(KEYS.vocab, []);
    const words = new Set(existing.map((v) => `${v.userId}:${v.word.toLowerCase()}`));
    write(KEYS.vocab, [...existing, ...buildVocabSeed().filter((v) => !words.has(`${v.userId}:${v.word.toLowerCase()}`))]);
    localStorage.setItem(KEYS.vocabSeeded, "1");
  }
  if (localStorage.getItem(KEYS.seeded)) return;
  const s = buildSeed();
  write(KEYS.users, s.users);
  write(KEYS.categories, s.categories);
  write(KEYS.posts, s.posts);
  write(KEYS.feedback, s.feedback);
  localStorage.setItem(KEYS.seeded, "1");
}

export const db = {
  users: () => read<User[]>(KEYS.users, []),
  setUsers: (v: User[]) => write(KEYS.users, v),
  categories: () => read<Category[]>(KEYS.categories, []),
  setCategories: (v: Category[]) => write(KEYS.categories, v),
  posts: () => read<Post[]>(KEYS.posts, []),
  setPosts: (v: Post[]) => write(KEYS.posts, v),
  feedback: () => read<WritingFeedback[]>(KEYS.feedback, []),
  setFeedback: (v: WritingFeedback[]) => write(KEYS.feedback, v),
  vocab: () => read<SavedWord[]>(KEYS.vocab, []),
  setVocab: (v: SavedWord[]) => write(KEYS.vocab, v),
  session: () => read<{ userId: string } | null>(KEYS.session, null),
  setSession: (v: { userId: string } | null, remember = true) => {
    if (v) {
      write(KEYS.session, v);
      if (!remember) sessionStorage.setItem("inkwell.ephemeral", "1");
    } else localStorage.removeItem(KEYS.session);
  },
};
