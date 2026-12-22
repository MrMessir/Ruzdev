import { useEffect, useMemo, useState } from "react";
import { XP_BY_DIFFICULTY, type Difficulty, type Task } from "../game/tasks";
import { topicIcon } from "../game/topics";
import { Link } from "../lib/router";
import { Icon } from "./Icons";
import { IconTile } from "./IconTile";
import { PixelCat } from "./PixelCat";

/**
 * Путь заданий: извилистая дорога из узлов. Узел — тема задания (пиксельная плитка),
 * цвет показывает состояние: пройден (с галочкой), «вы здесь» (свечение и кот), впереди.
 * Ничего не заблокировано: любое задание можно открыть, путь лишь подсказывает порядок.
 */
interface Geometry {
  W: number; // условная ширина дороги, всё остальное масштабируется вместе с ней
  NODE: number;
  ROW: number;
  TOP: number;
  OFFSETS: number[];
}
const DESKTOP: Geometry = { W: 560, NODE: 84, ROW: 130, TOP: 62, OFFSETS: [0, 84, 130, 84, 0, -84, -130, -84] };
// На телефоне дорога уже и выше: подписи не масштабируются вместе с ней, им нужно больше места.
const COMPACT: Geometry = { W: 400, NODE: 76, ROW: 152, TOP: 66, OFFSETS: [0, 60, 94, 60, 0, -60, -94, -60] };

function useCompact(): boolean {
  const query = "(max-width: 520px)";
  const [compact, setCompact] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setCompact(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return compact;
}

const SECTIONS: Record<Difficulty, { title: string; text: string }> = {
  1: { title: "Начальный уровень", text: "Первые шаги: простые функции, условия, строки." },
  2: { title: "Средний уровень", text: "Закрепляем: циклы, строки, списки, словари." },
  3: { title: "Продвинутый уровень", text: "Сложнее: алгоритмы и задачи в несколько шагов." },
};

interface Point {
  x: number;
  y: number;
}

function curve(a: Point, b: Point): string {
  const k = (b.y - a.y) * 0.55;
  return `M${a.x} ${a.y} C${a.x} ${a.y + k} ${b.x} ${b.y - k} ${b.x} ${b.y}`;
}

function Section({
  difficulty,
  tasks,
  done,
  nextId,
  cfg,
}: {
  difficulty: Difficulty;
  tasks: Task[];
  done: Set<string>;
  nextId?: string;
  cfg: Geometry;
}) {
  const { W, NODE, ROW, TOP, OFFSETS } = cfg;
  const geometry = useMemo(() => {
    const points: Point[] = tasks.map((_, i) => ({ x: W / 2 + OFFSETS[i % OFFSETS.length], y: TOP + i * ROW }));
    // Финиш ниже последнего узла с запасом под его подпись.
    const finish: Point = { x: W / 2, y: TOP + (tasks.length - 1) * ROW + ROW * 1.2 };
    const all = [...points, finish];
    const segments = all.slice(0, -1).map((p, i) => ({ d: curve(p, all[i + 1]), traveled: done.has(tasks[i].id) }));
    return { points, finish, segments, height: finish.y + 76 };
  }, [tasks, done, W, ROW, TOP, OFFSETS]);

  const solved = tasks.filter((task) => done.has(task.id)).length;
  const complete = solved === tasks.length;
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;
  const section = SECTIONS[difficulty];

  return (
    <section aria-labelledby={`path-${difficulty}`} className="mx-auto w-full max-w-[560px]">
      <header className="rounded-[22px] border border-line bg-graphite/45 px-5 py-4">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="flex shrink-0 gap-0.5">
            {Array.from({ length: difficulty }, (_, i) => (
              <Icon key={i} name="star" size={18} filled className="text-gold" />
            ))}
          </span>
          <h3 id={`path-${difficulty}`} className="min-w-0 flex-1 truncate text-base font-bold text-white">
            {section.title}
          </h3>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-mist">
            {solved} / {tasks.length}
          </span>
        </div>
        <p className="mt-1.5 text-sm text-mist">
          {section.text} +{XP_BY_DIFFICULTY[difficulty]} XP за задачу.
        </p>
        <div className="mt-3 h-1.5 rounded-full bg-coal" role="progressbar" aria-label={`Пройдено: ${section.title}`} aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={solved}>
          <div className="h-full rounded-full bg-lime-deep shadow-[0_0_8px_rgba(143,194,51,.6)] transition-[width] duration-500" style={{ width: pct(solved, tasks.length) }} />
        </div>
      </header>

      <div className="relative" style={{ aspectRatio: `${W} / ${geometry.height}` }}>
        <svg aria-hidden="true" viewBox={`0 0 ${W} ${geometry.height}`} className="absolute inset-0 size-full">
          {geometry.segments.map((segment, i) =>
            segment.traveled ? (
              <path key={i} d={segment.d} fill="none" stroke="#a3e635" strokeWidth="8" style={{ filter: "drop-shadow(0 0 6px rgba(163,230,53,.55))" }} />
            ) : (
              <path key={i} d={segment.d} fill="none" stroke="#3a403c" strokeWidth="6" strokeDasharray="2 13" strokeLinecap="square" />
            ),
          )}
        </svg>

        <ol className="m-0 list-none p-0" aria-label={section.title}>
          {tasks.map((task, i) => {
            const point = geometry.points[i];
            const isDone = done.has(task.id);
            const isNext = task.id === nextId;
            const status = isDone ? "решено" : isNext ? "следующее задание" : "ещё не решено";
            return (
              <li key={task.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: pct(point.x, W), top: pct(point.y, geometry.height), width: pct(NODE, W) }}>
                <Link
                  to={`/practice/${task.id}`}
                  aria-label={`${task.title}: ${status}, +${XP_BY_DIFFICULTY[task.difficulty]} XP`}
                  className="group relative block aspect-square rounded-xl outline-offset-4"
                >
                  {isNext && (
                    <>
                      <span aria-hidden="true" className="absolute -inset-2 animate-pulse rounded-2xl border-2 border-lime-active/60" />
                      <span className="absolute bottom-full left-1/2 mb-3 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-lime-soft py-1 pl-2 pr-3 text-xs font-bold text-ink shadow-[0_0_18px_rgba(200,246,90,.45)]">
                        <PixelCat mood="awake" size={24} />
                        Вы здесь
                      </span>
                    </>
                  )}
                  <IconTile
                    name={topicIcon(task.topic)}
                    state={isDone ? "done" : isNext ? "active" : "idle"}
                    className={`relative size-full transition-transform duration-150 group-hover:scale-105 ${isNext ? "scale-110" : ""}`}
                  />
                  {isDone && (
                    <span aria-hidden="true" className="absolute -bottom-1.5 -right-1.5 flex size-[36%] items-center justify-center rounded-full bg-coal text-lime-active ring-2 ring-lime-active/70">
                      <Icon name="check" strokeWidth={3} className="size-[64%]" />
                    </span>
                  )}
                  <span
                    className={`pointer-events-none absolute left-1/2 top-full mt-2 w-[185%] -translate-x-1/2 rounded-md bg-coal/70 px-1 text-center text-[11px] leading-tight sm:text-xs ${
                      isNext ? "font-bold text-white" : isDone ? "font-medium text-bone" : "text-mist group-hover:text-bone"
                    }`}
                  >
                    {task.title}
                  </span>
                </Link>
              </li>
            );
          })}
          <li aria-hidden="true" className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: pct(geometry.finish.x, W), top: pct(geometry.finish.y, geometry.height), width: pct(NODE * 0.8, W) }}>
            <IconTile name="flag" state={complete ? "done" : "idle"} className="size-full" />
            <span className={`absolute left-1/2 top-full mt-1 w-[220%] -translate-x-1/2 text-center text-xs ${complete ? "font-semibold text-lime-active" : "text-quiet"}`}>
              {complete ? "Уровень пройден" : "Конец уровня"}
            </span>
          </li>
        </ol>
      </div>
    </section>
  );
}

/** `tasks` — задания одного языка в порядке учебного маршрута. */
export function TaskPath({ tasks, done, nextId }: { tasks: Task[]; done: Set<string>; nextId?: string }) {
  const cfg = useCompact() ? COMPACT : DESKTOP;
  const groups = ([1, 2, 3] as const)
    .map((difficulty) => ({ difficulty, items: tasks.filter((task) => task.difficulty === difficulty) }))
    .filter((group) => group.items.length > 0);
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <Section key={group.difficulty} difficulty={group.difficulty} tasks={group.items} done={done} nextId={nextId} cfg={cfg} />
      ))}
    </div>
  );
}
