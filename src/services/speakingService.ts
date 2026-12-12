import type {
  SpeakingCategoryRef, SpeakingDifficulty, SpeakingDuration, SpeakingFeedback, SpeakingMetrics,
  SpeakingSession, SpeakingSessionSummary, SpeakingTopic, SpeakingAnalysisStatus,
} from "@/types";
import { api, type Page } from "./apiClient";

interface CategoryRefResponse { id: number; name: string; colour: string | null }
interface SessionResponse {
  id: number; topic: string; hints: string[]; difficulty: SpeakingDifficulty; durationSeconds: number;
  category: CategoryRefResponse | null; transcript: string; annotatedTranscript: string; metrics: SpeakingMetrics;
  analysisStatus: SpeakingAnalysisStatus; feedback: SpeakingFeedback | null; createdAt: string;
}
interface SummaryResponse {
  id: number; topic: string; difficulty: SpeakingDifficulty; durationSeconds: number; category: CategoryRefResponse | null;
  wordsPerMinute: number; overallScore: number | null; analysisStatus: SpeakingAnalysisStatus; createdAt: string;
}

const toCategory = (c: CategoryRefResponse | null): SpeakingCategoryRef | null =>
  c ? { id: String(c.id), name: c.name, color: c.colour ?? "" } : null;
const toSession = (s: SessionResponse): SpeakingSession => ({ ...s, id: String(s.id), category: toCategory(s.category) });
const toSummary = (s: SummaryResponse): SpeakingSessionSummary => ({ ...s, id: String(s.id), category: toCategory(s.category) });

export interface TopicRequest {
  difficulty: SpeakingDifficulty;
  categoryId: string | null;
  /** Topics already offered on the page, so a new one is different. */
  avoidTopics: string[];
}

export interface SessionSubmission {
  audio: Blob;
  topic: string;
  hints: string[];
  difficulty: SpeakingDifficulty;
  durationSeconds: SpeakingDuration;
  categoryId: string | null;
}

/** The file extension that matches the recorder's MIME type, so the server can read the format. */
function fileName(type: string): string {
  const base = type.split(";")[0] ?? "";
  const ext = { "audio/webm": "webm", "video/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "mp4", "audio/mpeg": "mp3", "audio/wav": "wav" }[base];
  return `recording.${ext ?? "webm"}`;
}

export const speakingService = {
  async generateTopic(req: TopicRequest): Promise<SpeakingTopic> {
    return api<SpeakingTopic>("/api/speaking/topics", {
      method: "POST",
      json: { difficulty: req.difficulty, categoryId: req.categoryId ? Number(req.categoryId) : null, avoidTopics: req.avoidTopics.slice(-10) },
    });
  },
  /** Uploads the recording. The API transcribes it, gives feedback, and keeps only the text. */
  async submitSession(s: SessionSubmission): Promise<SpeakingSession> {
    const form = new FormData();
    form.append("audio", s.audio, fileName(s.audio.type));
    form.append("topic", s.topic);
    s.hints.forEach((h) => form.append("hints", h));
    form.append("difficulty", s.difficulty);
    form.append("durationSeconds", String(s.durationSeconds));
    if (s.categoryId) form.append("categoryId", s.categoryId);
    return toSession(await api<SessionResponse>("/api/speaking/sessions", { method: "POST", form }));
  },
  async getSession(id: string): Promise<SpeakingSession> {
    return toSession(await api<SessionResponse>(`/api/speaking/sessions/${id}`));
  },
  async getSessions(opts: { categoryId?: string | undefined; page?: number; size?: number } = {}): Promise<Page<SpeakingSessionSummary>> {
    const res = await api<Page<SummaryResponse>>("/api/speaking/sessions", {
      query: { categoryId: opts.categoryId, page: opts.page ?? 0, size: opts.size ?? 20 },
    });
    return { ...res, content: res.content.map(toSummary) };
  },
  async reanalyze(id: string): Promise<SpeakingSession> {
    return toSession(await api<SessionResponse>(`/api/speaking/sessions/${id}/analyze`, { method: "POST" }));
  },
  async deleteSession(id: string): Promise<void> {
    await api<void>(`/api/speaking/sessions/${id}`, { method: "DELETE" });
  },
};
