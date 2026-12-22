import { useEffect, useMemo, useState } from "react";
import { fmtCall, fmtGot, fmtValue } from "../lib/taskFormat";
import { IconTile } from "./IconTile";
import { Icon } from "./Icons";
import { LinkButton } from "./Button";
import type { AttemptOutcome } from "../game/progressService";
import type { RunResult } from "../game/runner";
import type { LevelInfo } from "../game/rules";
import { levelInfo } from "../game/rules";
import { topicIcon } from "../game/topics";
import type { Task } from "../game/tasks";

type RowState = "run" | "ok" | "bad";

function TestRow({ task, index, state, got, error }: { task: Task; index: number; state: RowState; got?: string; error?: string }) {
  const test = task.tests[index];
  const base = "animate-rise flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2 font-mono text-[13px]";
  const tone =
    state === "ok" ? "border-lime/25 bg-graphite/60" : state === "bad" ? "animate-shake border-danger/40 bg-danger/10" : "border-line bg-raise";
  return (
    <li className={`${base} ${tone}`}>
      <span
        aria-hidden="true"
        className={`flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] ${
          state === "ok"
            ? "animate-pop border-lime bg-lime text-ink"
            : state === "bad"
              ? "border-danger bg-danger text-ink"
              : "animate-spin border-sky border-t-transparent"
        }`}
      >
        {state === "ok" && <Icon name="check" size={12} strokeWidth={3} />}
        {state === "bad" && <Icon name="close" size={12} strokeWidth={3} />}
      </span>
      <span className="min-w-0 break-words">
        {fmtCall(task.language, task.fnName, test.args)} <span className="text-quiet">→</span> {fmtValue(task.language, test.expected)}
      </span>
      {state === "bad" && (
        <span className="ml-auto text-xs text-danger">
          {error ? `ошибка: ${error}` : `ожидалось ${fmtValue(task.language, test.expected)}, получено ${fmtGot(task.language, got ?? "")}`}
        </span>
      )}
      <span className="sr-only">{state === "ok" ? "проверка пройдена" : state === "bad" ? "проверка не пройдена" : "идёт проверка"}</span>
    </li>
  );
}

/** Строки результатов проявляются по одной: каждая сначала «крутится», затем получает итог. */
export function TestRows({ task, result, revealed }: { task: Task; result: RunResult; revealed: number }) {
  return (
    <ul className="space-y-1.5">
      {result.results.map((r, i) => {
        if (i > revealed) return null;
        if (i === revealed) return <TestRow key={i} task={task} index={i} state="run" />;
        return <TestRow key={i} task={task} index={i} state={r.ok ? "ok" : "bad"} got={r.got} error={r.error} />;
      })}
    </ul>
  );
}

const CONFETTI_COLORS = ["#a3e635", "#fbbf24", "#7dd3fc", "#c8f65a"];

function Burst() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = Math.random() * Math.PI * 2;
        const radius = 60 + Math.random() * 90;
        return {
          dx: Math.round(Math.cos(angle) * radius * 1.6),
          dy: Math.round(Math.sin(angle) * radius),
          left: 28 + Math.round(Math.random() * 30),
          top: 22 + Math.round(Math.random() * 12),
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        };
      }),
    [],
  );
  return (
    <>
      {pieces.map((p, i) => (
        <i
          key={i}
          aria-hidden="true"
          className="animate-burst pointer-events-none absolute size-[7px] rounded-[2px]"
          style={{ left: p.left, top: p.top, background: p.color, ["--dx" as string]: `${p.dx}px`, ["--dy" as string]: `${p.dy}px` }}
        />
      ))}
    </>
  );
}

function XpBar({ from, to }: { from: number; to: number }) {
  const [width, setWidth] = useState(from);
  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setWidth(to)));
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return (
    <div role="progressbar" aria-label="Прогресс до следующего этапа" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(to * 100)} className="mt-3 h-2 overflow-hidden rounded-full bg-coal">
      <div
        className="h-full rounded-full bg-gradient-to-r from-lime-deep to-lime-soft shadow-[0_0_10px_rgba(163,230,53,.6)] transition-[width] delay-300 duration-1000 ease-out"
        style={{ width: `${Math.round(width * 100)}%` }}
      />
    </div>
  );
}

export function SuccessCard({ outcome, level, xp, nextTask }: { outcome: AttemptOutcome; level: LevelInfo; xp: number; nextTask?: Task }) {
  const xpBefore = xp - outcome.xpGained;
  const from = levelInfo(xpBefore).progress;
  const to = outcome.levelUp ? 1 : level.progress;
  return (
    <div className="animate-rise mt-3 space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-lime/45 bg-gradient-to-br from-lime/15 to-lime/5 p-4">
        {outcome.solvedNow && <Burst />}
        {outcome.solvedNow && <span className="animate-fly pointer-events-none absolute right-4 top-3 text-2xl font-extrabold text-gold">+{outcome.xpGained} XP</span>}
        <p className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-lime-active sm:text-2xl">
          <Icon name="star" size={26} filled className="text-gold" />
          {outcome.solvedNow ? "Решено!" : "Решение верное"}
        </p>
        <p className="mt-1 text-[13px] leading-relaxed text-bone/85">
          {outcome.solvedNow
            ? `Этап «${level.name}»: ${xpBefore} → ${xp} XP. ${level.next ? `До «${level.next.name}» осталось ${level.remaining} XP.` : "Это последний этап текущей версии."}`
            : "Это задание уже решено раньше, XP повторно не начисляется."}
        </p>
        {outcome.solvedNow && (
          <>
            <XpBar from={from} to={to} />
            <div className="mt-1.5 flex justify-between text-[11.5px] text-mist">
              <span>{level.name}</span>
              <span>{level.next?.name ?? "Максимум"}</span>
            </div>
          </>
        )}
        {outcome.levelUp && <p className="mt-3 text-sm font-semibold text-white">Новый этап: «{outcome.levelUp.name}»</p>}
      </div>

      {outcome.newBadges.map((badge) => (
        <div key={badge.id} className="animate-rise flex items-center gap-3 rounded-2xl border border-gold/40 bg-graphite/70 p-3 [animation-delay:.9s]">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold">
            <Icon name="medal" size={20} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Новый значок: {badge.title}</p>
            <p className="text-xs text-mist">{badge.description}</p>
          </div>
        </div>
      ))}

      <div className="animate-rise flex items-center gap-3 rounded-2xl border border-line bg-graphite/70 p-3 [animation-delay:1.1s]">
        {nextTask ? (
          <>
            <IconTile name={topicIcon(nextTask.topic)} className="size-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-quiet">Следующее задание</p>
              <p className="truncate text-sm font-semibold">{nextTask.title}</p>
            </div>
            <LinkButton to={`/practice/${nextTask.id}`} size="sm">
              Дальше
            </LinkButton>
          </>
        ) : (
          <>
            <p className="min-w-0 flex-1 text-sm text-mist">Все задания этого курса пройдены.</p>
            <LinkButton to="/practice" size="sm">
              К списку заданий
            </LinkButton>
          </>
        )}
      </div>
    </div>
  );
}

export function AlmostCard({ okCount, total, hintsLeft, onHint }: { okCount: number; total: number; hintsLeft: boolean; onHint: () => void }) {
  return (
    <div className="animate-rise mt-3 rounded-2xl border border-gold/35 bg-gold/[.07] p-4">
      <p className="text-base font-extrabold text-gold">Почти получилось</p>
      <p className="mt-1 text-[13px] leading-relaxed text-bone/85">
        Пройдено {okCount} из {total} проверок. Сравните ожидаемое и полученное в красных строках. Попытка ничего не отнимает: поправьте код и запустите снова.
      </p>
      {hintsLeft && (
        <button type="button" onClick={onHint} className="mt-2 text-sm font-semibold text-sky hover:underline">
          Показать подсказку
        </button>
      )}
    </div>
  );
}
