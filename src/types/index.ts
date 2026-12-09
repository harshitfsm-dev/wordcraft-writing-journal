export interface PublicUser {
  id: string;
  name: string;
  email: string;
}

export interface Category {
  id: string;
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
  saved: boolean;
  createdAt: string;
}

export interface SavedWord {
  id: string;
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
