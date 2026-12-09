import type { SavedWord, VocabularySuggestion } from "@/types";
import { api, ApiRequestError, fetchAll } from "./apiClient";
interface VocabularyResponse { id: number; word: string; meaning: string; description: string | null; sentences: string[]; sourcePostId: number | null; createdAt: string }
const key = (w: string) => w.trim().toLowerCase();
const toWord = (v: VocabularyResponse): SavedWord => ({ id: String(v.id), word: v.word, meaning: v.meaning, partOfSpeech: "", originalWord: "", examples: v.sentences, sourcePostId: v.sourcePostId === null ? null : String(v.sourcePostId), savedAt: v.createdAt });
async function listAll(): Promise<VocabularyResponse[]> {
  return fetchAll<VocabularyResponse>("/api/vocabulary");
}
export const vocabularyService = {
  async getSaved(): Promise<SavedWord[]> {
    return (await listAll()).map(toWord);
  },
  /** The API writes the meaning and example sentences itself, so only the word and its source post are sent. */
  async save(v: Pick<VocabularySuggestion, "word">, sourcePostId: string | null = null): Promise<SavedWord> {
    try {
      const json = { word: v.word, ...(sourcePostId ? { sourcePostId: Number(sourcePostId) } : {}) };
      return toWord(await api<VocabularyResponse>("/api/vocabulary", { method: "POST", json }));
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 409) {
        const existing = (await listAll()).find((x) => key(x.word) === key(v.word));
        if (existing) return toWord(existing);
      }
      throw e;
    }
  },
  async remove(word: string): Promise<void> {
    const found = (await listAll()).find((x) => key(x.word) === key(word));
    if (found) await api<void>(`/api/vocabulary/${found.id}`, { method: "DELETE" });
  },
};
