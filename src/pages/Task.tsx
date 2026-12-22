import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { Button, LinkButton } from "../components/Button";
import { CodeEditor } from "../components/CodeEditor";
import { IconTile } from "../components/IconTile";
import { Icon } from "../components/Icons";
import { PixelCat, type CatMood } from "../components/PixelCat";
import { AlmostCard, SuccessCard, TestRows } from "../components/TaskResults";
import { useGame } from "../game/GameContext";
import type { AttemptOutcome } from "../game/progressService";
import { progressService } from "../game/progressService";
import { runTask, type RunResult } from "../game/runner";
import { TASKS, XP_BY_DIFFICULTY, getTask, taskLevel, type Task as TaskDef } from "../game/tasks";
import { topicIcon } from "../game/topics";
import { Link } from "../lib/router";
import { fmtCall, fmtValue, splitStatement } from "../lib/taskFormat";
import { usePageTitle } from "../lib/usePageTitle";

const card = "rounded-[20px] border border-line bg-graphite/45 p-5";

/** Строки результатов проявляются по одной (у тех, кто просит меньше анимации, сразу целиком). */
function useReveal(result: RunResult | null): number {
  const [revealed, setRevealed] = useState(0);
  useEffect(() => {
    if (!result || result.status !== "ok") {
      setRevealed(0);
      return;
    }
    const total = result.results.length;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRevealed(total);
      return;
    }
    setRevealed(0);
    const step = Math.max(120, Math.min(280, 1400 / Math.max(total, 1)));
    const id = window.setInterval(() => {
      setRevealed((n) => {
        const next = Math.min(n + 1, total);
        if (next >= total) window.clearInterval(id);
        return next;
      });
    }, step);
    return () => window.clearInterval(id);
  }, [result]);
  return revealed;
}

function Statement({ text }: { text: string }) {
  return (
    <p className="text-[14.5px] leading-[1.65] text-bone/90">
      {splitStatement(text).map((part, i) =>
        part.code ? (
          <code key={i} className="rounded-lg border border-line bg-raise px-1.5 py-px font-mono text-[12.5px] text-gold">
            {part.text}
          </code>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </p>
  );
}

function TaskView({ task }: { task: TaskDef }) {
  usePageTitle(task.title);
  const { progress, submit, level, xp } = useGame();
  const [code, setCode] = useState(task.starter);
  const [draftReady, setDraftReady] = useState(false);
  const [draftSaveEnabled, setDraftSaveEnabled] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [outcome, setOutcome] = useState<AttemptOutcome | null>(null);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [hints, setHints] = useState(0);
  const revealed = useReveal(result);

  useEffect(() => {
    let cancelled = false;
    progressService
      .getDraft(task.id)
      .then((draft) => {
        if (cancelled) return;
        setCode(draft ?? task.starter);
        setDraftReady(true);
        setDraftSaveEnabled(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setDraftError(error instanceof Error ? error.message : "Не удалось загрузить черновик.");
        setDraftReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [task.id, task.starter]);

  useEffect(() => {
    if (!draftReady || !draftSaveEnabled) return;
    const timeout = window.setTimeout(() => {
      void progressService
        .saveDraft(task.id, code)
        .then(() => setDraftError(null))
        .catch((error: unknown) => setDraftError(error instanceof Error ? error.message : "Не удалось сохранить черновик."));
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [task.id, code, draftReady, draftSaveEnabled]);

  const solved = Boolean(progress.completions[task.id]);
  const nextTask = TASKS.find((t) => t.language === task.language && t.id !== task.id && !progress.completions[t.id]);
  const passed = result?.status === "ok" && result.results.length > 0 && result.results.every((r) => r.ok);

  // Путь по курсу: те же задания, что на странице «Практика», в том же порядке.
  const course = TASKS.filter((t) => t.language === task.language && taskLevel(t) === taskLevel(task));
  const position = course.findIndex((t) => t.id === task.id);
  const windowStart = Math.max(0, Math.min(position - 5, course.length - 8));
  const dots = course.slice(windowStart, windowStart + 8);
  const previous = course[position - 1];
  const following = course[position + 1];

  const change = (value: string) => {
    setCode(value);
    setDraftSaveEnabled(true);
    setDraftError(null);
  };

  const run = async () => {
    if (running) return;
    setRunning(true);
    setOutcome(null);
    setSubmissionError(null);
    try {
      const r = await runTask(task, code);
      setResult(r);
      const ok = r.status === "ok" && r.results.length > 0 && r.results.every((x) => x.ok);
      setOutcome(await submit(task.id, ok));
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "Не удалось сохранить попытку.");
    } finally {
      setRunning(false);
    }
  };

  const total = result?.status === "ok" ? result.results.length : 0;
  const finished = result !== null && !running && (result.status !== "ok" || revealed >= total);
  const checking = running || (result?.status === "ok" && revealed < total);
  const okCount = result?.status === "ok" ? result.results.filter((r) => r.ok).length : 0;

  let mood: CatMood = solved ? "happy" : "sleep";
  let message = solved ? "Это задание уже решено. Можно улучшить решение." : "Ошибки ничего не отнимают.";
  if (checking) {
    mood = "awake";
    message = "Проверяю…";
  } else if (finished && passed) {
    mood = "happy";
    message = outcome?.solvedNow === false ? "Верно! Это задание уже было решено." : "Отлично! Так держать.";
  } else if (finished && result?.status === "ok") {
    mood = "awake";
    message = "Почти! Посмотри, где ответ отличается.";
  } else if (finished) {
    mood = "awake";
    message = "В коде ошибка. Это нормально, поправим.";
  }

  const pill = checking
    ? { text: "идёт проверка", tone: "border-sky/40 text-sky" }
    : finished && result?.status === "ok"
      ? passed
        ? { text: `${okCount} из ${total}`, tone: "border-lime/40 bg-lime/10 text-lime" }
        : { text: `${okCount} из ${total}`, tone: "border-danger/40 bg-danger/10 text-danger" }
      : finished
        ? { text: "ошибка в коде", tone: "border-danger/40 bg-danger/10 text-danger" }
        : { text: "не запускали", tone: "border-line text-quiet" };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Link to="/practice" className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] text-mist transition-colors hover:border-lime-active/40 hover:text-bone">
          <Icon name="arrowLeft" size={16} />
          Практика
        </Link>
        <IconTile name={topicIcon(task.topic)} state="active" className="size-11 shrink-0" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold tracking-tight text-white">{task.title}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-mist">
            <span className="flex gap-0.5" role="img" aria-label={`Сложность ${task.difficulty} из 3`}>
              {Array.from({ length: task.difficulty }, (_, i) => (
                <Icon key={i} name="star" size={14} filled className="text-gold" />
              ))}
            </span>
            <span>{task.topic}</span>
            <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-px font-bold text-gold">+{XP_BY_DIFFICULTY[task.difficulty]} XP</span>
            {solved && <span className="rounded-full border border-lime/40 bg-lime/10 px-2.5 py-px font-bold text-lime">Решено</span>}
          </p>
        </div>
        <nav aria-label="Навигация по заданиям" className="ml-auto flex items-center gap-3 text-[13px] text-mist">
          <span className="hidden gap-1 sm:flex" aria-hidden="true">
            {dots.map((d) => (
              <b
                key={d.id}
                className={`size-[9px] rounded-[3px] ${d.id === task.id ? "border-2 border-lime-active bg-transparent shadow-[0_0_8px_rgba(163,230,53,.6)]" : progress.completions[d.id] ? "bg-lime" : "bg-raise"}`}
              />
            ))}
          </span>
          <span className="tabular-nums">
            {position + 1} из {course.length}
          </span>
          {[
            { to: previous, label: "Предыдущее задание", icon: "arrowLeft" as const },
            { to: following, label: "Следующее задание в курсе", icon: "arrowRight" as const },
          ].map(({ to, label, icon }) =>
            to ? (
              <Link key={label} to={`/practice/${to.id}`} aria-label={`${label}: ${to.title}`} className="flex size-9 items-center justify-center rounded-full border border-line bg-graphite/60 text-mist transition-colors hover:border-lime-active/50 hover:text-lime-active">
                <Icon name={icon} size={16} />
              </Link>
            ) : (
              <span key={label} aria-hidden="true" className="flex size-9 items-center justify-center rounded-full border border-line/60 text-quiet/50">
                <Icon name={icon} size={16} />
              </span>
            ),
          )}
        </nav>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section aria-labelledby="statement" className={`${card} min-w-0`}>
          <h2 id="statement" className="mb-3 flex items-center gap-2 text-[13px] font-bold">
            <Icon name="file" size={17} className="text-sky" />
            Условие
          </h2>
          <div className="space-y-3">
            {task.statement.map((p) => (
              <Statement key={p} text={p} />
            ))}
          </div>

          <h3 className="mb-2 mt-5 text-[13px] font-bold">Примеры</h3>
          <ul className="space-y-1.5">
            {task.tests.slice(0, 3).map((test, i) => (
              <li key={i} className="flex items-center gap-2 rounded-xl border border-line bg-raise/70 px-3 py-2 font-mono text-[12.5px]">
                <span className="min-w-0 truncate">{fmtCall(task.language, task.fnName, test.args)}</span>
                <span className="text-quiet">→</span>
                <span className="ml-auto shrink-0 text-lime">{fmtValue(task.language, test.expected)}</span>
              </li>
            ))}
          </ul>

          <h3 className="mb-2 mt-5 flex items-center gap-2 text-[13px] font-bold">
            <Icon name="help" size={17} className="text-sky" />
            Подсказки <span className="text-xs font-medium text-quiet">· ничего не стоят</span>
          </h3>
          <ol className="space-y-2">
            {task.hints.map((hint, i) =>
              i < hints ? (
                <li key={hint} className="animate-rise rounded-xl border border-sky/40 bg-sky/[.06] px-3 py-2.5 text-[13px] leading-relaxed text-bone/90">
                  <span className="mr-2 font-mono text-sky">{i + 1}.</span>
                  {hint}
                </li>
              ) : i === hints ? (
                <li key={hint} className="rounded-xl border border-dashed border-line px-3 py-2.5">
                  <button type="button" onClick={() => setHints((h) => h + 1)} className="flex items-center gap-2 text-[13px] font-bold text-sky hover:underline">
                    <Icon name="chevron" size={14} className="rotate-90" />
                    Показать подсказку {i + 1} из {task.hints.length}
                  </button>
                </li>
              ) : (
                <li key={hint} className="rounded-xl border border-dashed border-line px-3 py-2.5 text-[13px] text-quiet">
                  Подсказка {i + 1} откроется после предыдущей
                </li>
              ),
            )}
          </ol>

          <div className="mt-5 flex items-center gap-3 border-t border-line pt-4">
            <PixelCat mood={mood} size={48} className="shrink-0" />
            <p aria-live="polite" className="flex min-h-9 items-center rounded-xl rounded-bl-sm border border-line bg-raise/70 px-3 py-2 text-[12.5px] leading-snug text-mist">
              {message}
            </p>
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          <section aria-labelledby="editor-h" className={`${card} p-4`}>
            <h2 id="editor-h" className="sr-only">
              Решение
            </h2>
            <div className="mb-3 flex items-center gap-3">
              <span className="flex items-center gap-2 rounded-[10px] border border-line bg-raise px-3 py-1.5 font-mono text-[12.5px]">
                solution.{task.language === "python" ? "py" : "js"}
                <i className="rounded-[5px] bg-lime/15 px-1.5 py-px font-sans text-[10px] font-bold not-italic text-lime">{task.language === "python" ? "PY" : "JS"}</i>
              </span>
              <span className="ml-auto hidden text-xs text-quiet sm:block">
                <kbd className="rounded-md border border-b-2 border-line bg-raise px-1.5 font-mono text-[11px] text-mist">Ctrl</kbd> +{" "}
                <kbd className="rounded-md border border-b-2 border-line bg-raise px-1.5 font-mono text-[11px] text-mist">Enter</kbd> — запуск
              </span>
            </div>
            <CodeEditor id="code" language={task.language} value={code} onChange={change} onRun={run} disabled={running || !draftReady} hideLabel />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={run} loading={running} disabled={!draftReady} className="gap-2.5">
                {!running && <Icon name="play" size={16} filled />}
                {running ? "Проверяем…" : "Запустить проверку"}
              </Button>
              <Button variant="secondary" onClick={() => change(task.starter)} disabled={running || !draftReady}>
                <Icon name="refresh" size={16} />
                Сбросить код
              </Button>
              <span className="ml-auto text-xs text-quiet">{task.tests.length} проверок</span>
            </div>
          </section>

          <section aria-labelledby="results-h" className={card}>
            <div className="mb-3 flex items-center gap-3">
              <h2 id="results-h" className="text-[13px] font-bold">
                Результаты
              </h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold ${pill.tone}`}>{pill.text}</span>
            </div>

            <div aria-live="polite" className="space-y-3">
              {draftError && (
                <p role="alert" className="text-sm text-danger">
                  Черновик: {draftError}
                </p>
              )}
              {submissionError && (
                <p role="alert" className="text-sm text-danger">
                  {submissionError}
                </p>
              )}

              {!result && !running && (
                <p className="rounded-2xl border border-dashed border-line px-4 py-3.5 text-center text-[13px] text-quiet">Нажмите «Запустить проверку»: кот посмотрит, что получилось.</p>
              )}

              {result && result.status !== "ok" && (
                <div role="alert" className="animate-rise rounded-2xl border border-danger/40 bg-danger/10 p-4 text-danger">
                  <p className="font-semibold">
                    {result.status === "compile_error" && "В коде есть синтаксическая ошибка"}
                    {result.status === "missing_function" && `Не найдена функция ${task.fnName}`}
                    {result.status === "timeout" && "Проверка остановлена"}
                    {result.status === "error" && "Не удалось выполнить код"}
                  </p>
                  <p className="mt-1 text-sm">
                    {result.message ??
                      (task.language === "python"
                        ? `Назовите функцию ${task.fnName} и объявите её через def.`
                        : `Назовите функцию ${task.fnName} и объявите её через function.`)}
                  </p>
                </div>
              )}

              {result && result.status === "ok" && <TestRows task={task} result={result} revealed={revealed} />}

              {result && result.logs.length > 0 && (
                <div className="border-t border-line pt-3">
                  <p className="text-[13px] font-semibold">{task.language === "python" ? "Вывод print" : "Вывод console.log"}</p>
                  <pre className="mt-1 overflow-x-auto font-mono text-[13px] text-mist">{result.logs.join("\n")}</pre>
                </div>
              )}

              {finished && result?.status === "ok" && passed && outcome && <SuccessCard outcome={outcome} level={level} xp={xp} nextTask={nextTask} />}
              {finished && result?.status === "ok" && !passed && (
                <AlmostCard okCount={okCount} total={total} hintsLeft={hints < task.hints.length} onHint={() => setHints((h) => Math.min(h + 1, task.hints.length))} />
              )}

              {finished && outcome && !passed && outcome.newBadges.length > 0 && (
                <ul className="space-y-1 text-[15px]">
                  {outcome.newBadges.map((b) => (
                    <li key={b.id}>
                      Новый значок: <span className="font-semibold">{b.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function TaskPage({ taskId }: { taskId: string }) {
  const { user } = useAuth();
  const task = getTask(taskId);
  usePageTitle(task ? task.title : "Задание не найдено");
  if (!user) return null;
  if (!task) {
    return (
      <div className="max-w-xl">
        <h1 className="heading text-3xl">Такого задания нет</h1>
        <p className="mt-3 text-mist">Возможно, ссылка устарела.</p>
        <div className="mt-6">
          <LinkButton to="/practice">К списку заданий</LinkButton>
        </div>
      </div>
    );
  }
  return <TaskView key={task.id} task={task} />;
}
