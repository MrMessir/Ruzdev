import { apiRequest } from "../lib/api";
import type { BadgeDef, LevelInfo, Progress } from "./rules";

export interface AttemptOutcome {
  progress: Progress;
  solvedNow: boolean;
  alreadySolved: boolean;
  xpGained: number;
  newBadges: BadgeDef[];
  levelUp: LevelInfo | null;
}

export const progressService = {
  get(): Promise<{ progress: Progress; newBadges: BadgeDef[] }> {
    return apiRequest("/progress");
  },

  recordAttempt(taskId: string, passed: boolean): Promise<AttemptOutcome> {
    return apiRequest("/progress/attempts", { method: "POST", body: { taskId, passed } });
  },

  async getDraft(taskId: string): Promise<string | null> {
    const response = await apiRequest<{ code: string | null }>(`/progress/drafts/${encodeURIComponent(taskId)}`);
    return response.code;
  },

  async saveDraft(taskId: string, code: string): Promise<void> {
    await apiRequest<{ ok: true }>(`/progress/drafts/${encodeURIComponent(taskId)}`, {
      method: "PUT",
      body: { code: code.slice(0, 20_000) },
    });
  },
};
