export interface PublicUser {
  id: string;
  name: string;
  email: string;
}

/** A category is for writing (posts) or speaking practice, never both. */
export type CategoryType = "WRITING" | "SPEAKING";

export interface Category {
  id: string;
  name: string;
  description: string;
  color: string;
  type: CategoryType;
  /** Posts in a writing category, sessions in a speaking one. */
  usageCount: number;
  createdAt: string;
}

export type PostStatus = "draft" | "analyzed";

export interface PostAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  /** Download URL (a temporary signed link from the API) or a local preview for a file not yet uploaded. */
  dataUrl: string;
  /** Present only for a file chosen in the editor that has not been uploaded yet. */
  file?: File;
}

export interface Post {
  id: string;
  title: string;
  content: string; // HTML
  categoryId: string | null;
  attachments?: PostAttachment[];
  isPublished: boolean;
  status: PostStatus;
  feedbackOutdated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VocabularySuggestion {
  word: string;
  partOfSpeech: string;
  meaning: string;
  originalWord: string;
  exampleSentence: string;
}
export interface SentenceImprovement {
  original: string;
  improved: string;
  explanation: string;
}
export interface WritingFeedback {
  postId: string;
  improvedVersion: { title: string; content: string };
  vocabulary: VocabularySuggestion[];
  sentenceImprovements: SentenceImprovement[];
  createdAt: string;
}

export interface SavedWord {
  id: string;
  word: string;
  partOfSpeech: string;
  meaning: string;
  originalWord: string;
  examples: string[];
  /** The user's own note, such as where they met the word. */
  note: string | null;
  sourcePostId: string | null;
  savedAt: string;
}

export type SortOption = "newest" | "oldest" | "updated" | "words";
export interface PostFilters {
  search?: string;
  categoryId?: string; // "all" | "none" | id
  from?: string;
  to?: string;
  sort?: SortOption;
}

// Speaking practice

export type SpeakingDifficulty = "EASY" | "MEDIUM" | "HARD";
export type SpeakingDuration = 60 | 120 | 300;
export type SpeakingAnalysisStatus = "PENDING" | "COMPLETED" | "FAILED";
export type MistakeType =
  | "TENSE" | "ARTICLE" | "PREPOSITION" | "SUBJECT_VERB_AGREEMENT" | "WORD_ORDER"
  | "WORD_CHOICE" | "PLURAL" | "PRONOUN" | "SENTENCE_STRUCTURE" | "OTHER";

export interface SpeakingTopic {
  topic: string;
  hints: string[];
}

export interface SpeakingCategoryRef {
  id: string;
  name: string;
  color: string;
}

export interface SpeakingMetrics {
  wordCount: number;
  speakingSeconds: number;
  wordsPerMinute: number;
  pauseCount: number;
  longestPauseSeconds: number;
  fillerCount: number;
  fillerWords: { word: string; count: number }[];
}

export interface SpeakingMistake {
  type: MistakeType;
  original: string;
  corrected: string;
  explanation: string;
}

export interface SpeakingFeedback {
  summary: string;
  scores: { fluency: number; grammar: number; vocabulary: number; relevance: number; overall: number };
  mistakes: SpeakingMistake[];
  repeatedPatterns: { mistakeType: MistakeType; description: string; occurrences: number }[];
  tips: string[];
  improvedVersion: string;
}

export interface SpeakingSession {
  id: string;
  topic: string;
  hints: string[];
  difficulty: SpeakingDifficulty;
  durationSeconds: number;
  category: SpeakingCategoryRef | null;
  transcript: string;
  /** The transcript with "[pause 3.1s]" markers. */
  annotatedTranscript: string;
  metrics: SpeakingMetrics;
  analysisStatus: SpeakingAnalysisStatus;
  /** Null until the analysis has completed. */
  feedback: SpeakingFeedback | null;
  createdAt: string;
}

export interface SpeakingSessionSummary {
  id: string;
  topic: string;
  difficulty: SpeakingDifficulty;
  durationSeconds: number;
  category: SpeakingCategoryRef | null;
  wordsPerMinute: number;
  overallScore: number | null;
  analysisStatus: SpeakingAnalysisStatus;
  createdAt: string;
}

/** A post an answer was taken from. */
export interface AnswerSource {
  postId: string;
  title: string;
  /** The attached file the excerpt is from; null when it is from the entry itself. */
  fileName: string | null;
  excerpt: string;
}

export interface Answer {
  /** May contain citations such as "[post 12]"; see `parseAnswer`. */
  text: string;
  sources: AnswerSource[];
}

/** One question on the Ask page and what became of it. */
export interface ChatTurn {
  id: string;
  question: string;
  askedAt: number;
  answer: Answer | null;
  error: string | null;
}
