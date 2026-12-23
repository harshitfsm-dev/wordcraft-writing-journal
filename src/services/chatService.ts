import type { Answer, AnswerSource } from "@/types";
import { CHAT_BASE_URL } from "@/lib/config";
import { inCitedOrder } from "@/utils/answer";
import { api, ApiRequestError } from "./apiClient";

/** The longest question inkwell-gen accepts. */
export const MAX_QUESTION_LENGTH = 2000;
/** inkwell-gen cuts excerpts at this length. */
const EXCERPT_LENGTH = 300;

interface SourceResponse { post_id: number; title: string; file_name: string | null; score: number; excerpt: string }
interface ChatResponse { answer: string; sources: SourceResponse[] }

/** Excerpts can start with the title and file name, which are already shown above them. */
function cleanExcerpt(s: SourceResponse): string {
  let text = s.excerpt.trim();
  for (const heading of [s.title, s.file_name]) {
    if (heading && text.startsWith(heading)) text = text.slice(heading.length).trim();
  }
  return s.excerpt.length >= EXCERPT_LENGTH && text ? `${text}…` : text;
}

const toSource = (s: SourceResponse): AnswerSource => ({
  postId: String(s.post_id), title: s.title, fileName: s.file_name, excerpt: cleanExcerpt(s),
});

export const chatService = {
  /** Answers from the signed-in user's own posts. Each question stands alone: earlier ones are not sent. */
  async ask(question: string): Promise<Answer> {
    try {
      const res = await api<ChatResponse>("/api/v1/chat", { method: "POST", json: { question }, baseUrl: CHAT_BASE_URL });
      return { text: res.answer, sources: inCitedOrder(res.answer, res.sources.map(toSource)) };
    } catch (err) {
      if (err instanceof ApiRequestError && err.status >= 500) {
        throw new ApiRequestError("The answer could not be generated. Please try again in a moment.", err.status);
      }
      throw err;
    }
  },
};
