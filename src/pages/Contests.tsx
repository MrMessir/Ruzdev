import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/Button";
import { CodeEditor } from "../components/CodeEditor";
import { DifficultyDots } from "../components/game";
import { Icon } from "../components/Icons";
import { Avatar, Badge } from "../components/ui";
import { useGame } from "../game/GameContext";
import type { Difficulty } from "../game/tasks";
import { runTask } from "../game/runner";
import { apiRequest } from "../lib/api";
import { useLocation } from "../lib/router";
import { usePageTitle } from "../lib/usePageTitle";

interface DuelTask {
  id: string;
  title: string;
  topic: string;
  difficulty: Difficulty;
  summary: string;
  statement: string[];
  fnName: string;
  starter: string;
  testsCount: number;
  tests: { args: unknown[]; expected: unknown }[];
  hints: string[];
}

interface DuelPlayer {
  id: string;
  nickname: string;
  ready: boolean;
  passed: boolean;
  solvedAt: string | null;
  isMine: boolean;
}

interface DuelState {
  id: string;
  code: string;
  language: "javascript" | "python";
  difficulty: Difficulty;
  status: "waiting" | "countdown" | "coding" | "finished";
  creatorId: string;
  winnerId: string | null;
  studyEndsAt: string | null;
  solveEndsAt: string | null;
  players: DuelPlayer[];
  task: DuelTask | null;
}

interface DuelHistory {
  id: string;
  won: boolean;
  taskTitle: string;
  at: string;
}

const HISTORY_KEY = "ruzdev_duel_history";
const DUEL_CODE_PATTERN = /^[A-Z0-9]{3}-[A-Z0-9]{3}$/;

function readHistory(): DuelHistory[] {
  try {
    const value = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveHistory(record: DuelHistory) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify([record, ...readHistory()].slice(0, 20)));
}

function formatTime(seconds: number) {
  const safe = Math.max(0, seconds);
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

export default function Contests() {
  usePageTitle("Соревнования");
  const { user, preferredLanguage } = useAuth();
  const { submit } = useGame();
  const { search } = useLocation();
  const [difficulty, setDifficulty] = useState<Difficulty>(1);
  const [joinCode, setJoinCode] = useState(() => new URLSearchParams(search).get("room")?.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6).replace(/^(.{3})(.{3}).*$/, "$1-$2") ?? "");
  const [duel, setDuel] = useState<DuelState | null>(null);
  const [queueWaiting, setQueueWaiting] = useState(false);
  const [code, setCode] = useState("");
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [history, setHistory] = useState<DuelHistory[]>(readHistory);
  const [autoJoinAttempted, setAutoJoinAttempted] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!duel) return;
    const timer = window.setInterval(async () => {
      try {
        setDuel(await apiRequest<DuelState>(`/duels/${duel.id}`));
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Не удалось обновить дуэль.");
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [duel?.id]);

  useEffect(() => {
    if (!duel?.task || duel.status !== "coding" || code) return;
    setCode(duel.task.starter);
  }, [duel?.task?.id, duel?.status]);

  useEffect(() => {
    if (!queueWaiting) return;
    const timer = window.setInterval(async () => {
      try {
        const state = await apiRequest<DuelState | { waiting: boolean }>(`/duels/queue`);
        if ("waiting" in state && state.waiting) return;
        if ("id" in state) {
          setQueueWaiting(false);
          setDuel(state);
          setNotice("Соперник найден.");
        }
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Не удалось проверить очередь.");
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [queueWaiting]);

  useEffect(() => {
    if (autoJoinAttempted || !joinCode || !DUEL_CODE_PATTERN.test(joinCode)) return;
    setAutoJoinAttempted(true);
    void joinRoom(joinCode);
  }, [autoJoinAttempted, joinCode]);

  useEffect(() => {
    if (!duel || duel.status !== "finished" || !duel.task) return;
    const recordId = `${duel.id}-${duel.winnerId ?? "draw"}`;
    if (history.some((item) => item.id === recordId)) return;
    const won = duel.winnerId === user?.id;
    const record: DuelHistory = { id: recordId, won, taskTitle: duel.task.title, at: new Date().toISOString() };
    saveHistory(record);
    setHistory((items) => [record, ...items]);
  }, [duel?.status, duel?.winnerId, duel?.task?.id, history, user?.id]);

  const createRoom = async () => {
    setError("");
    try {
      const room = await apiRequest<DuelState>("/duels/rooms", {
        method: "POST",
        body: { language: preferredLanguage, difficulty },
      });
      setDuel(room);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось создать комнату.");
    }
  };

  const joinRoom = async (codeValue = joinCode) => {
    const normalized = codeValue.trim().toUpperCase();
    if (!DUEL_CODE_PATTERN.test(normalized)) {
      setError("Введите код формата ABC-123.");
      return;
    }
    setError("");
    try {
      setDuel(await apiRequest<DuelState>(`/duels/rooms/${encodeURIComponent(normalized)}/join`, { method: "POST" }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось войти в комнату.");
    }
  };

  const ready = async () => {
    if (!duel) return;
    setError("");
    try {
      setDuel(await apiRequest<DuelState>(`/duels/rooms/${duel.code}/ready`, { method: "POST" }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось подтвердить готовность.");
    }
  };

  const startRoom = async () => {
    if (!duel) return;
    setError("");
    try {
      setDuel(await apiRequest<DuelState>(`/duels/rooms/${duel.code}/start`, { method: "POST" }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось начать дуэль.");
    }
  };

  const joinQueue = async () => {
    setError("");
    setQueueWaiting(false);
    try {
      const result = await apiRequest<DuelState | { waiting: true }>("/duels/queue", {
        method: "POST",
        body: { language: preferredLanguage, difficulty },
      });
      if ("id" in result) setDuel(result);
      else setQueueWaiting(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось войти в очередь.");
    }
  };

  const leaveQueue = async () => {
    try {
      await apiRequest<{ ok: boolean }>("/duels/queue", { method: "DELETE" });
      setQueueWaiting(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось выйти из очереди.");
    }
  };

  const copyInvite = async () => {
    if (!duel) return;
    const url = `${window.location.origin}/contests?room=${duel.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Не удалось скопировать ссылку.");
    }
  };

  const runCheck = async () => {
    if (!duel?.task || running) return;
    setRunning(true);
    setError("");
    setNotice("");
    try {
      const result = await runTask({
        id: duel.task.id,
        language: duel.language,
        title: duel.task.title,
        topic: duel.task.topic,
        difficulty: duel.task.difficulty,
        summary: duel.task.summary,
        statement: duel.task.statement,
        fnName: duel.task.fnName,
        starter: duel.task.starter,
        tests: duel.task.tests,
        hints: duel.task.hints,
      } as Parameters<typeof runTask>[0], code);
      const passed = result.status === "ok" && result.results.length > 0 && result.results.every((item) => item.ok);
      if (passed) {
        await submit(duel.task.id, true);
        setNotice("Решение принято. Ожидаем результат соперника.");
      } else {
        setNotice("Пока не все тесты пройдены.");
      }
      setDuel(await apiRequest<DuelState>(`/duels/${duel.id}/submit`, {
        method: "POST",
        body: { passed, code },
      }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось отправить решение.");
    } finally {
      setRunning(false);
    }
  };

  const studyRemaining = duel?.studyEndsAt ? Math.max(0, Math.ceil((Date.parse(duel.studyEndsAt) - now) / 1000)) : 0;
  const solveRemaining = duel?.solveEndsAt ? Math.max(0, Math.ceil((Date.parse(duel.solveEndsAt) - now) / 1000)) : 0;
  const wins = history.filter((item) => item.won).length;
  const losses = history.length - wins;

  if (!user) return null;

  if (queueWaiting) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full border border-lime-active/25 bg-forest/30 text-lime-active">
          <Icon name="zap" size={30} />
        </span>
        <h1 className="heading mt-5 text-3xl">Поиск соперника</h1>
        <p className="mt-2 text-sm text-mist">Ищем игрока той же сложности и языка.</p>
        <Button variant="secondary" className="mt-6" onClick={() => void leaveQueue()}>Отменить поиск</Button>
      </div>
    );
  }

  if (duel) {
    const mine = duel.players.find((player) => player.isMine);
    const opponent = duel.players.find((player) => !player.isMine);

    if (duel.status === "waiting") {
      const bothReady = duel.players.length === 2 && duel.players.every((player) => player.ready);
      return (
        <div className="space-y-6">
          <header className="border-b border-line pb-5">
            <p className="text-xs font-semibold uppercase tracking-[.14em] text-lime-active">RUZDEV / Комната дуэли</p>
            <h1 className="heading mt-2 text-2xl sm:text-3xl">Ожидание соперника</h1>
          </header>
          <section className="rounded-[28px] border border-lime/20 bg-graphite p-6 text-center sm:p-8">
            <Badge tone="muted">{duel.language === "javascript" ? "JavaScript" : "Python"} · сложность {duel.difficulty}</Badge>
            <p className="mt-5 text-sm text-mist">Код комнаты</p>
            <p className="mt-2 font-mono text-4xl font-bold tracking-[.08em] text-lime-active">{duel.code}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button variant="secondary" onClick={() => void copyInvite()}>{copied ? "Ссылка скопирована" : "Скопировать приглашение"}</Button>
              <Button onClick={() => void ready()} variant={mine?.ready ? "secondary" : "primary"}>
                {mine?.ready ? "Готовность подтверждена" : "Я готов"}
              </Button>
            </div>
            {duel.creatorId === mine?.id && (
              <Button className="mt-4" disabled={!bothReady} onClick={() => void startRoom()}>
                Начать дуэль
              </Button>
            )}
          </section>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <section className="grid gap-3 sm:grid-cols-2">
            {duel.players.map((player) => (
              <div key={player.id} className="flex items-center gap-3 rounded-[20px] border border-line bg-graphite p-4">
                <Avatar name={player.nickname} />
                <div>
                  <p className="font-semibold">{player.nickname}</p>
                  <p className="mt-1 text-xs text-mist">{player.ready ? "Подтвердил готовность" : "Ещё не готов"}</p>
                </div>
              </div>
            ))}
            {duel.players.length === 1 && (
              <div className="flex items-center gap-3 rounded-[20px] border border-dashed border-line bg-graphite/50 p-4 text-mist">
                <span className="flex size-10 items-center justify-center rounded-full border border-line">?</span>
                <p className="text-sm">Ждём второго игрока</p>
              </div>
            )}
          </section>
        </div>
      );
    }

    if (duel.status === "countdown") {
      return (
        <div className="space-y-6">
          <header className="flex items-end justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.14em] text-lime-active">Изучение задания</p>
              <h1 className="heading mt-2 text-2xl sm:text-3xl">У вас есть одна минута</h1>
            </div>
            <p className="font-mono text-4xl font-bold text-lime-active">{formatTime(studyRemaining)}</p>
          </header>
          {duel.task && (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
              <section className="rounded-[22px] border border-lime/20 bg-graphite p-5 sm:p-6">
                <Badge tone="muted">{duel.task.topic}</Badge>
                <h2 className="mt-4 text-2xl font-bold">{duel.task.title}</h2>
                <div className="mt-5 space-y-3 border-t border-line pt-5">
                  {duel.task.statement.map((paragraph) => (
                    <p key={paragraph} className="text-sm leading-relaxed text-bone">{paragraph}</p>
                  ))}
                </div>
              </section>
              <aside className="rounded-[22px] border border-line bg-graphite p-5">
                <p className="text-sm font-semibold">Во время дуэли нельзя:</p>
                <ul className="mt-3 space-y-2 text-sm text-mist">
                  <li>• Вставлять код</li>
                  <li>• Перетаскивать текст в редактор</li>
                  <li>• Использовать подсказки ИИ во время таймера</li>
                  <li>• Менять задачу соперника</li>
                </ul>
              </aside>
            </div>
          )}
        </div>
      );
    }

    if (duel.status === "coding" && duel.task) {
      return (
        <div className="space-y-6">
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.14em] text-lime-active">RUZDEV / Дуэль запущена</p>
              <h1 className="heading mt-2 text-2xl sm:text-3xl">{duel.task.title}</h1>
            </div>
            <p className="font-mono text-4xl font-bold text-lime-active">{formatTime(solveRemaining)}</p>
          </header>
          <section className="grid gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <div className="flex items-center gap-3 rounded-[20px] border border-lime-active/25 bg-forest/20 p-4">
              <Avatar name={mine?.nickname ?? "Вы"} />
              <div><p className="text-xs text-mist">Вы</p><p className="font-semibold">{mine?.nickname}</p></div>
            </div>
            <div className="flex items-center justify-center px-4 text-quiet">VS</div>
            <div className="flex items-center gap-3 rounded-[20px] border border-line bg-graphite p-4">
              <Avatar name={opponent?.nickname ?? "Соперник"} />
              <div><p className="text-xs text-mist">Соперник</p><p className="font-semibold">{opponent?.nickname ?? "Ожидание"}</p></div>
            </div>
          </section>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,.75fr)_minmax(0,1.25fr)]">
            <section className="rounded-[22px] border border-line bg-graphite p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <Badge tone="muted">{duel.task.topic}</Badge>
                <DifficultyDots difficulty={duel.task.difficulty} />
              </div>
              <div className="mt-5 space-y-3">
                {duel.task.statement.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-relaxed text-bone">{paragraph}</p>
                ))}
              </div>
              <p className="mt-5 border-l-2 border-l-forest pl-3 text-sm text-mist">
                Проверок: {duel.task.testsCount}
              </p>
            </section>
            <section className="min-w-0 space-y-4">
              <CodeEditor
                id="duel-code"
                language={duel.language}
                value={code}
                onChange={setCode}
                onRun={() => void runCheck()}
                disabled={running}
                noPaste
                onPasteAttempt={() => setNotice("Вставка кода отключена на дуэли.")}
              />
              <Button onClick={() => void runCheck()} loading={running}>Отправить решение</Button>
              {notice && <p role="status" className="text-sm text-lime-active">{notice}</p>}
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            </section>
          </div>
        </div>
      );
    }

    if (duel.status === "finished") {
      const won = duel.winnerId === user.id;
      const draw = !duel.winnerId;
      return (
        <div className="mx-auto max-w-2xl py-8 text-center">
          <span className={`mx-auto flex size-16 items-center justify-center rounded-full ${won ? "bg-lime-soft text-ink" : "border border-line bg-raise text-mist"}`}>
            <Icon name={won ? "trophy" : draw ? "calendar" : "close"} size={30} />
          </span>
          <h1 className="heading mt-5 text-3xl">{won ? "Победа!" : draw ? "Ничья" : "Соперник победил"}</h1>
          <p className="mt-2 text-sm text-mist">{duel.task?.title}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button onClick={() => setDuel(null)}>В лобби дуэлей</Button>
          </div>
        </div>
      );
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-lime-active">RUZDEV / Соревнования</p>
          <h1 className="heading mt-2 text-2xl sm:text-3xl">Дуэли между игроками</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">
            Общее задание, одна минута на изучение и отдельный таймер решения. Вставка кода отключена.
          </p>
        </div>
        <Badge tone="muted">{wins} побед · {losses} поражений</Badge>
      </header>

      {error && <p role="alert" className="rounded-[16px] border border-danger/60 bg-danger/10 p-4 text-sm text-danger">{error}</p>}

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,.55fr)]">
        <div className="relative overflow-hidden rounded-[28px] border border-lime/20 bg-[radial-gradient(90%_130%_at_100%_100%,rgba(163,230,53,.12),transparent_60%),linear-gradient(180deg,#0a0c0a,#060706)] p-6 sm:p-8">
          <div className="relative max-w-xl">
            <div className="flex items-center gap-3 text-lime-active">
              <Icon name="zap" size={26} />
              <span className="text-[17px] font-semibold">Быстрый матчмейкинг</span>
            </div>
            <h2 className="mt-3 text-[clamp(1.7rem,3vw,2.35rem)] font-bold leading-tight">Найти реального соперника</h2>
            <p className="mt-3 text-sm leading-relaxed text-mist">
              Язык: {preferredLanguage === "javascript" ? "JavaScript" : "Python"}
            </p>
            <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Сложность дуэли">
              {([1, 2, 3] as Difficulty[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={difficulty === value}
                  onClick={() => setDifficulty(value)}
                  className={`flex h-11 items-center gap-2 rounded-md border px-4 text-sm ${difficulty === value ? "border-lime-active/40 bg-forest text-lime-active" : "border-line bg-graphite text-mist"}`}
                >
                  <DifficultyDots difficulty={value} />
                  {value === 1 ? "Легко" : value === 2 ? "Средне" : "Сложно"}
                </button>
              ))}
            </div>
            <Button size="xl" className="mt-7" onClick={() => void joinQueue()}>
              <Icon name="play" size={18} fill="currentColor" />
              Войти в очередь
            </Button>
          </div>
        </div>

        <aside className="rounded-[28px] border border-line bg-graphite p-6">
          <h2 className="text-lg font-bold">Комната для друга</h2>
          <p className="mt-2 text-sm leading-relaxed text-mist">Создайте комнату или войдите по коду друга.</p>
          <Button className="mt-5" block onClick={() => void createRoom()}>Создать комнату</Button>
          <label className="mt-5 block">
            <span className="mb-2 block text-xs font-semibold text-mist">Код комнаты</span>
            <input
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              placeholder="ABC-123"
              maxLength={7}
              className="h-11 w-full rounded-md border border-line bg-coal px-3 font-mono text-sm uppercase text-bone outline-none focus:border-lime-active"
            />
          </label>
          <Button variant="secondary" className="mt-3" block onClick={() => void joinRoom()}>Войти по коду</Button>
        </aside>
      </section>

      <section aria-labelledby="duel-history">
        <h2 id="duel-history" className="text-xl font-bold">История дуэлей</h2>
        {history.length === 0 ? (
          <div className="mt-4 rounded-[20px] border border-line bg-graphite p-6 text-sm text-mist">Первая дуэль добавит запись сюда.</div>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {history.map((record) => (
              <li key={record.id} className="flex items-center gap-3 px-2 py-4">
                <span className={`flex size-8 items-center justify-center rounded-md ${record.won ? "bg-forest text-lime-active" : "bg-danger/10 text-danger"}`}>
                  <Icon name={record.won ? "trophy" : "close"} size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{record.taskTitle}</p>
                  <p className="mt-1 text-xs text-mist">{record.won ? "Победа" : "Поражение"}</p>
                </div>
                <p className="text-xs text-quiet">{new Date(record.at).toLocaleDateString("ru-RU")}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
