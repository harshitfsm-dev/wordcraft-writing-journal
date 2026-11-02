import type { SavedWord, VocabularySuggestion } from "@/types";
import { db } from "@/utils/storage";
import { delay, uid } from "@/utils/text";
import { buildExamples } from "@/utils/vocabExamples";
import { authService } from "./authService";

const key = (w: string) => w.trim().toLowerCase();

export const vocabularyService = {
  async getSaved(): Promise<SavedWord[]> {
    await delay(150);
    const userId = authService.currentUserId();
    return db.vocab().filter((v) => v.userId === userId).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  },
  async save(v: VocabularySuggestion, sourcePostId: string | null): Promise<SavedWord> {
    await delay(150);
    const userId = authService.currentUserId();
    const all = db.vocab();
    const existing = all.find((s) => s.userId === userId && key(s.word) === key(v.word));
    if (existing) return existing;
    const word: SavedWord = {
      id: uid(), userId, word: v.word, partOfSpeech: v.partOfSpeech, meaning: v.meaning, originalWord: v.originalWord,
      examples: buildExamples(v.word, v.partOfSpeech, v.exampleSentence), sourcePostId, savedAt: new Date().toISOString(),
    };
    db.setVocab([...all, word]);
    return word;
  },
  async remove(word: string): Promise<void> {
    await delay(120);
    const userId = authService.currentUserId();
    db.setVocab(db.vocab().filter((s) => !(s.userId === userId && key(s.word) === key(word))));
  },
};
