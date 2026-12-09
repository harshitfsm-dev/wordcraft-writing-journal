import type { VocabularySuggestion } from "@/types";
/**
 * Browser-side bookkeeping the API does not provide:
 *  - vocabulary suggestions (returned once when a post is analyzed, never stored by the API)
 *  - entries edited since their last analysis
 *  - feedback the user marked as saved
 * Kept in sessionStorage / localStorage and keyed by post id.
 */
const SUGGESTIONS = "inkwell.suggestions";
const OUTDATED = "inkwell.outdated";
const SAVED = "inkwell.savedFeedback";
function read<T>(store: Storage, key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function idSet(key: string) {
  const ids = () => new Set(read<string[]>(localStorage, key, []));
  const write = (s: Set<string>) => localStorage.setItem(key, JSON.stringify([...s]));
  return {
    has: (id: string) => ids().has(id),
    add: (id: string) => write(ids().add(id)),
    remove: (id: string) => { const s = ids(); s.delete(id); write(s); },
  };
}
export const suggestionCache = {
  get: (postId: string) => read<Record<string, VocabularySuggestion[]>>(sessionStorage, SUGGESTIONS, {})[postId] ?? [],
  set(postId: string, list: VocabularySuggestion[]) {
    const all = read<Record<string, VocabularySuggestion[]>>(sessionStorage, SUGGESTIONS, {});
    all[postId] = list;
    sessionStorage.setItem(SUGGESTIONS, JSON.stringify(all));
  },
  remove(postId: string) {
    const all = read<Record<string, VocabularySuggestion[]>>(sessionStorage, SUGGESTIONS, {});
    delete all[postId];
    sessionStorage.setItem(SUGGESTIONS, JSON.stringify(all));
  },
};
export const outdatedPosts = idSet(OUTDATED);
export const savedFeedback = idSet(SAVED);
