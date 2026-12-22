import { Icon } from "./Icons";
import { formatDate } from "../lib/format";
import { BADGES, type LevelInfo, type Progress } from "../game/rules";

export function DifficultyDots({ difficulty }: { difficulty: 1 | 2 | 3 }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`Сложность ${difficulty} из 3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`size-2 ${i <= difficulty ? "bg-lime" : "bg-line"}`} />
      ))}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-1.5 w-full overflow-hidden rounded-sm bg-raise">
      <div className="h-full rounded-sm bg-lime-active transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function LevelCard({ level }: { level: LevelInfo }) {
  return (
    <div className="border-y border-line bg-graphite px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center border border-line font-mono text-sm text-lime-active">
          {String(level.number).padStart(2, "0")}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wide text-quiet">Текущий этап</p>
          <p className="truncate text-base font-semibold">{level.name}</p>
        </div>
        <p className="ml-auto shrink-0 text-right font-mono tabular-nums">
          <span className="text-lg font-medium text-bone">{level.xp}</span>
          <span className="ml-1 text-xs text-quiet">XP</span>
        </p>
      </div>
      <div className="mt-4">
        <ProgressBar value={level.progress} label="Прогресс до следующего этапа" />
        <p className="mt-2 text-xs text-mist">
          {level.next
            ? `До этапа «${level.next.name}» осталось ${level.remaining} XP`
            : "Все этапы текущей версии пройдены. Новые задания скоро появятся."}
        </p>
      </div>
    </div>
  );
}

export function BadgeGrid({ progress, hasBio, only }: { progress: Progress; hasBio: boolean; only?: "locked" | "earned" }) {
  const items = BADGES.map((b) => ({ b, earnedAt: progress.badges[b.id], value: Math.min(b.value(progress, { hasBio }), b.target) })).filter((x) =>
    only === "locked" ? !x.earnedAt : only === "earned" ? Boolean(x.earnedAt) : true,
  );
  return (
    <ul className="grid gap-x-6 sm:grid-cols-2">
      {items.map(({ b, earnedAt, value }) => (
        <li key={b.id} className="flex gap-3 border-b border-line py-3">
          <span className={`flex size-8 shrink-0 items-center justify-center ${earnedAt ? "bg-forest text-lime-active" : "bg-raise text-quiet"}`}>
            {earnedAt ? <Icon name="check" size={18} /> : <span className="text-xs tabular-nums">{value}/{b.target}</span>}
          </span>
          <div className="min-w-0">
            <p className={`text-sm font-semibold ${earnedAt ? "text-bone" : "text-mist"}`}>{b.title}</p>
            <p className="mt-0.5 text-xs text-quiet">{b.description}</p>
            {earnedAt && <p className="mt-1 text-xs text-lime-active">Получен {formatDate(earnedAt)}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
