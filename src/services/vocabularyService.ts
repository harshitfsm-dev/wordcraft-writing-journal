import type { SavedWord, VocabularySuggestion } from "@/types";
import { api, ApiRequestError, fetchAll } from "./apiClient";
interface VocabularyResponse { id: number; word: string; meaning: string; description: string | null; sentences: string[]; sourcePostId: number | null; createdAt: string }
const key = (w: string) => w.trim().toLowerCase();
const toWord = (v: VocabularyResponse): SavedWord => ({ id: String(v.id), word: v.word, meaning: v.meaning, partOfSpeech: "", originalWord: "", examples: v.sentences, note: v.description, sourcePostId: v.sourcePostId === null ? null : String(v.sourcePostId), savedAt: v.createdAt });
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
  /** Adds a word by hand. The API writes its meaning and examples, so this takes a few seconds. */
  async add(word: string, note: string): Promise<SavedWord> {
    const json = { word: word.trim(), ...(note.trim() ? { description: note.trim() } : {}) };
    try {
      return toWord(await api<VocabularyResponse>("/api/vocabulary", { method: "POST", json }));
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 409) throw new ApiRequestError(`"${word.trim()}" is already in your vocabulary.`, 409);
      if (e instanceof ApiRequestError && e.status === 422) throw new ApiRequestError(`We couldn't find a meaning for "${word.trim()}". Check the spelling and try again.`, 422);
      throw e;
    }
  },
  /** Asks the AI again for the word's meaning and example sentences. */
  async regenerate(id: string): Promise<SavedWord> {
    return toWord(await api<VocabularyResponse>(`/api/vocabulary/${id}/regenerate`, { method: "POST" }));
  },
  async removeById(id: string): Promise<void> {
    await api<void>(`/api/vocabulary/${id}`, { method: "DELETE" });
  },
  async remove(word: string): Promise<void> {
    const found = (await listAll()).find((x) => key(x.word) === key(word));
    if (found) await api<void>(`/api/vocabulary/${found.id}`, { method: "DELETE" });
  },
};
