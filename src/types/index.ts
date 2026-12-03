export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  createdAt: string;
}
export type PublicUser = Omit<User, "password">;

export interface Category {
  id: string;
  userId: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
}

export type PostStatus = "draft" | "analyzed";

export interface PostAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export interface Post {
  id: string;
  userId: string;
  title: string;
  content: string; // HTML
  categoryId: string | null;
  attachments?: PostAttachment[];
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
  saved: boolean;
  createdAt: string;
}

export interface SavedWord {
  id: string;
  userId: string;
  word: string;
  partOfSpeech: string;
  meaning: string;
  originalWord: string;
  examples: string[];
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
