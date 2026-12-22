import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { DifficultyDots, LevelCard } from "../components/game";
import { Icon } from "../components/Icons";
import { IconTile } from "../components/IconTile";
import { TaskPath } from "../components/TaskPath";
import { Badge, EmptyState } from "../components/ui";
import { useGame } from "../game/GameContext";
import { TASKS, XP_BY_DIFFICULTY, taskLevel, type Difficulty } from "../game/tasks";
import { TASK_LEVELS, type TaskLevelId } from "../game/levels";
import { LANGUAGE_OPTIONS } from "../game/languages";
import { topicIcon } from "../game/topics";
import { Link, useLocation } from "../lib/router";
import { levelTaskCount } from "../components/TaskLevels";
import { pluralize } from "../lib/format";
import { usePageTitle } from "../lib/usePageTitle";

type StatusFilter = "all" | "todo" | "solved";

const difficultyLabels: Record<Difficulty, string> = {
  1: "Начальный",
  2: "Средний",
  3: "Продвинутый",
};

const controlClass = "h-10 w-full rounded-md border border-line bg-graphite px-3 text-sm text-bone outline-none transition-colors focus:border-lime-active";

export default function Practice() {
  usePageTitle("Практика");
  const { progress, level } = useGame();
  const { user, preferredLanguage } = useAuth();
  const { search } = useLocation();
  const [query, setQuery] = useState(() => new URLSearchParams(search).get("q") ?? "");
  const [topic, setTopic] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [levelTab, setLevelTab] = useState<TaskLevelId>(1);
  // Путь — основной вид; если пришли из поиска (?q=…), показываем список с результатами.
  const [view, setView] = useState<"path" | "list">(() => (new URLSearchParams(search).get("q") ? "list" : "path"));
  const currentLevel = TASK_LEVELS.find((item) => item.id === levelTab) ?? TASK_LEVELS[0];

  const languageTasks = TASKS.filter((task) => task.language === preferredLanguage);
  const solvedCount = languageTasks.filter((task) => progress.completions[task.id]).length;
  const doneIds = new Set(languageTasks.filter((task) => progress.completions[task.id]).map((task) => task.id));
  const levelTasks = languageTasks.filter((task) => taskLevel(task) === levelTab);
  const nextTask = levelTasks.find((task) => !doneIds.has(task.id));
  const languageLabel = LANGUAGE_OPTIONS.find((language) => language.id === preferredLanguage)?.label ?? preferredLanguage;
  const topics = [...new Set(languageTasks.map((task) => task.topic))].sort((a, b) => a.localeCompare(b, "ru"));
  const visibleTasks = languageTasks.filter((task) => {
    const needle = query.trim().toLocaleLowerCase();
    const matchesQuery = !needle || [task.title, task.topic, task.summary].some((value) => value.toLocaleLowerCase().includes(needle));
    const matchesTopic = topic === "all" || task.topic === topic;
    const matchesDifficulty = difficulty === "all" || String(task.difficulty) === difficulty;
    const isSolved = Boolean(progress.completions[task.id]);
    const matchesStatus = status === "all" || (status === "solved" ? isSolved : !isSolved);
    return taskLevel(task) === levelTab && matchesQuery && matchesTopic && matchesDifficulty && matchesStatus;
  });

  useEffect(() => {
    const q = new URLSearchParams(search).get("q") ?? "";
    setQuery(q);
    if (q) setView("list");
  }, [search]);
  if (!user) return null;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-lime-active">RUZDEV / Практика</p>
          <h1 className="heading mt-2 text-2xl sm:text-3xl">Задачи</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">
            Пишите и проверяйте код в браузере. На {languageLabel} решено {solvedCount} из {languageTasks.length}.
          </p>
        </div>
        <Badge tone="muted">{languageLabel} · локальная проверка</Badge>
      </header>

      <LevelCard level={level} />

      <section aria-label="Уровни задач">
        <div className="grid gap-3 sm:grid-cols-3">
          {TASK_LEVELS.map((item) => {
            const active = item.id === levelTab;
            const count = levelTaskCount(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setLevelTab(item.id)}
                className={`flex min-w-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                  active ? "border-lime-active/50 bg-forest/50" : "border-line bg-graphite/70 hover:border-lime-active/30"
                }`}
              >
                <IconTile name={item.icon} state={active ? "active" : "idle"} className={`size-10 shrink-0 ${item.available ? "" : "opacity-60"}`} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-bone">{item.title}</span>
                  <span className="block text-xs text-mist">{item.available ? `${count} ${pluralize(count, "задача", "задачи", "задач")}` : "Скоро"}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {currentLevel.available ? (
        <>
      <div className="flex justify-end">
        <div role="group" aria-label="Вид списка заданий" className="inline-flex rounded-full border border-line bg-graphite/80 p-1">
          {([
            ["path", "Путь"],
            ["list", "Список"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={`h-9 rounded-full px-5 text-sm font-semibold transition-colors ${view === value ? "bg-forest text-lime-active shadow-[inset_0_0_0_1px_rgba(163,230,53,.28)]" : "text-mist hover:text-bone"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {view === "path" ? (
        <TaskPath tasks={levelTasks} done={doneIds} nextId={nextTask?.id} />
      ) : (
        <>
      <section aria-label="Поиск и фильтры задач" className="border-y border-line py-4">
        <div className="grid gap-3 md:grid-cols-[minmax(12rem,1.4fr)_minmax(8rem,.8fr)_minmax(8rem,.8fr)]">
          <label className="relative block">
            <span className="sr-only">Поиск по задачам</span>
            <Icon name="search" size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-quiet" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Название, тема или описание"
              className={`${controlClass} pl-9`}
            />
          </label>
          <label className="block">
            <span className="sr-only">Тема</span>
            <select value={topic} onChange={(event) => setTopic(event.target.value)} className={controlClass}>
              <option value="all">Все темы</option>
              {topics.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">Сложность</span>
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className={controlClass}>
              <option value="all">Любая сложность</option>
              {Object.entries(difficultyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Статус решения">
            {([
              ["all", "Все"],
              ["todo", "Не решены"],
              ["solved", "Решены"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
                className={`rounded-md px-3 py-1.5 text-sm transition-colors ${status === value ? "bg-forest text-lime-active" : "text-mist hover:bg-raise hover:text-bone"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs tabular-nums text-quiet" aria-live="polite">
            {visibleTasks.length} {pluralize(visibleTasks.length, "задача", "задачи", "задач")}
          </p>
        </div>
      </section>

      <section aria-labelledby="task-list-heading">
        <h2 id="task-list-heading" className="sr-only">Список заданий</h2>
        {visibleTasks.length === 0 ? (
          <EmptyState
            icon="search"
            title="Подходящих задач не найдено"
            action={(
              <button type="button" className="text-sm font-semibold text-lime-active hover:text-bone" onClick={() => {
                setQuery("");
                setTopic("all");
                setDifficulty("all");
                setStatus("all");
              }}>
                Сбросить фильтры
              </button>
            )}
          >
            Попробуйте изменить поисковый запрос или выбрать другие фильтры.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {visibleTasks.map((task) => {
              const isSolved = Boolean(progress.completions[task.id]);
              return (
                <li key={task.id}>
                  <Link to={`/practice/${task.id}`} className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-2 py-4 transition-colors hover:bg-raise/60 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:gap-5 sm:px-3">
                    <IconTile name={topicIcon(task.topic)} state={isSolved ? "done" : "idle"} className="size-10 shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-bone group-hover:text-lime-active">{task.title}</span>
                      <span className="mt-1 block truncate text-xs text-mist">{task.topic} · {task.summary}</span>
                    </span>
                    <span className="hidden sm:block"><DifficultyDots difficulty={task.difficulty} /></span>
                    <span className="text-right">
                      <span className={`block text-xs font-medium ${isSolved ? "text-lime-active" : "font-mono text-mist"}`}>
                        {isSolved ? "Решено" : `+${XP_BY_DIFFICULTY[task.difficulty]} XP`}
                      </span>
                      <span className="mt-1 block text-[11px] text-quiet sm:hidden">{difficultyLabels[task.difficulty]}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

        </>
      )}
        </>
      ) : (
        <EmptyState
          icon="info"
          title={`Уровень ${currentLevel.id}: ${currentLevel.title} — скоро`}
          action={
            <button type="button" className="text-sm font-semibold text-lime-active hover:text-bone" onClick={() => setLevelTab(1)}>
              Перейти к тренажёрам
            </button>
          }
        >
          {currentLevel.description} Этот уровень ещё в разработке: пока доступны тренажёры.
        </EmptyState>
      )}

      <section aria-labelledby="progress-note" className="border-l-2 border-l-forest px-4 py-1">
        <h2 id="progress-note" className="text-sm font-semibold">Как начисляется прогресс</h2>
        <p className="mt-1 text-sm leading-relaxed text-mist">
          XP начисляется один раз за первое решение. Ошибки ничего не отнимают. Код выполняется в браузере; результат проверки сохраняется в аккаунте.
        </p>
      </section>
    </div>
  );
}
