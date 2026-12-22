import { TASK_LEVELS } from "../game/levels";
import { TASKS, taskLevel } from "../game/tasks";
import { pluralize } from "../lib/format";
import { IconTile } from "./IconTile";

const languages = [...new Set(TASKS.map((task) => task.language))];

/** Сколько заданий уровня в самом большом курсе (одного языка). */
export function levelTaskCount(levelId: number): number {
  return Math.max(0, ...languages.map((language) => TASKS.filter((task) => task.language === language && taskLevel(task) === levelId).length));
}

/** Три уровня задач: от тренажёров к реальной работе. */
export function TaskLevels({ className = "" }: { className?: string }) {
  return (
    <ol aria-label="Три уровня задач" className={className}>
      {TASK_LEVELS.map((level, index) => {
        const count = levelTaskCount(level.id);
        const isLast = index === TASK_LEVELS.length - 1;
        return (
          <li key={level.id} className={`relative flex gap-4 ${isLast ? "" : "pb-6"}`}>
            {!isLast && <span aria-hidden="true" className="absolute bottom-0 left-5 top-11 w-px -translate-x-1/2 bg-line" />}
            <IconTile name={level.icon} state={level.available ? "active" : "idle"} className={`relative size-10 shrink-0 ${level.available ? "" : "opacity-60"}`} />
            <div className="min-w-0 flex-1 pt-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-semibold text-white">{level.title}</p>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    level.available ? "border-lime/25 bg-forest/70 text-lime" : "border-line bg-raise text-mist"
                  }`}
                >
                  {level.available ? `${count} ${pluralize(count, "задача", "задачи", "задач")}` : "Скоро"}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-mist">{level.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
