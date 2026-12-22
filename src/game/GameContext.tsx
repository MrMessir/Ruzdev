import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { progressService, type AttemptOutcome } from "./progressService";
import { emptyProgress, levelInfo, totalXp, type LevelInfo, type Progress } from "./rules";

interface GameValue {
  progress: Progress;
  error: string | null;
  xp: number;
  level: LevelInfo;
  submit: (taskId: string, passed: boolean) => Promise<AttemptOutcome>;
}

const GameContext = createContext<GameValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const hasBio = Boolean(user && user.bio.length > 0);
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setProgress(emptyProgress());
      setError(null);
      return;
    }
    let cancelled = false;
    progressService
      .get()
      .then((r) => {
        if (!cancelled) {
          setProgress(r.progress);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Не удалось загрузить прогресс.");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, hasBio]);

  const submit = useCallback(
    async (taskId: string, passed: boolean) => {
      if (!userId) throw new Error("Нет активного профиля.");
      const outcome = await progressService.recordAttempt(taskId, passed);
      setProgress(outcome.progress);
      return outcome;
    },
    [userId, hasBio],
  );

  const value = useMemo<GameValue>(() => {
    const xp = totalXp(progress);
    return { progress, error, xp, level: levelInfo(xp), submit };
  }, [progress, error, submit]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame нужно вызывать внутри <GameProvider>.");
  return ctx;
}
