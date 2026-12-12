import type { MistakeType, SpeakingDifficulty, SpeakingDuration } from "@/types";

export const DIFFICULTIES: { value: SpeakingDifficulty; label: string; hint: string }[] = [
  { value: "EASY", label: "Easy", hint: "Everyday, personal topics" },
  { value: "MEDIUM", label: "Medium", hint: "Opinions with reasons" },
  { value: "HARD", label: "Hard", hint: "Abstract, debatable ideas" },
];

export const DURATIONS: { value: SpeakingDuration; label: string }[] = [
  { value: 60, label: "1 min" },
  { value: 120, label: "2 min" },
  { value: 300, label: "5 min" },
];

export const difficultyLabel = (d: SpeakingDifficulty) => DIFFICULTIES.find((x) => x.value === d)?.label ?? d;

export const MISTAKE_LABELS: Record<MistakeType, string> = {
  TENSE: "Verb tense",
  ARTICLE: "Articles (a, an, the)",
  PREPOSITION: "Prepositions",
  SUBJECT_VERB_AGREEMENT: "Subject–verb agreement",
  WORD_ORDER: "Word order",
  WORD_CHOICE: "Word choice",
  PLURAL: "Plurals",
  PRONOUN: "Pronouns",
  SENTENCE_STRUCTURE: "Sentence structure",
  OTHER: "Other",
};

/** 75 -> "1:15" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function durationLabel(seconds: number): string {
  return seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds}s`;
}
