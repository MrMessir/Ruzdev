import type { ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { LinkButton } from "../components/Button";
import { ProgressBar } from "../components/game";
import { BarsGlyph, Icon, type IconName } from "../components/Icons";
import { EmptyState } from "../components/ui";
import { useGame } from "../game/GameContext";
import { LANGUAGE_OPTIONS } from "../game/languages";
import { BADGES, LEVELS, STARTING_RATING, solvedCount } from "../game/rules";
import { TASKS, getTask } from "../game/tasks";
import { formatDate, formatDateTime } from "../lib/format";
import { Link } from "../lib/router";
import { usePageTitle } from "../lib/usePageTitle";
import type { ActivityKind } from "../types";

const activityLabels: Record<ActivityKind, string> = {
  profile_created: "Профиль создан",
  signed_in: "Вход в аккаунт",
  profile_updated: "Профиль обновлён",
  settings_updated: "Настройки изменены",
};

const cardBase = "rounded-[20px] border border-line bg-graphite/45";

function Check({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-[22px] shrink-0 items-center justify-center rounded-full border ${
        done ? "border-lime-active/70 bg-lime/10 text-lime-active" : "border-line bg-coal"
      }`}
    >
      {done && <Icon name="check" size={13} strokeWidth={2.6} />}
    </span>
  );
}

function StatCard({ icon, iconClass = "text-lime-active", label, value, note, to }: { icon: IconName; iconClass?: string; label: string; value: ReactNode; note?: string; to?: string }) {
  const body = (
    <>
      <div className="flex items-center gap-3 text-[15px] text-mist">
        <Icon name={icon} size={28} className={iconClass} />
        {label}
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-[34px] font-bold leading-none tabular-nums">{value}</p>
          {note && <p className="mt-2 text-[15px] text-mist">{note}</p>}
        </div>
        {to && <Icon name="chevron" size={22} className="mb-1 text-bone/80 transition-transform group-hover:translate-x-0.5 group-hover:text-lime-active" />}
      </div>
    </>
  );
  return to ? (
    <Link to={to} className={`${cardBase} group block p-5 transition-colors hover:border-lime-active/40`}>
      {body}
    </Link>
  ) : (
    <div className={`${cardBase} p-5`}>{body}</div>
  );
}

export default function Dashboard() {
  usePageTitle("Главная");
  const { user, activity, preferredLanguage } = useAuth();
  const { progress, level } = useGame();
  if (!user) return null;

  const hasBio = user.bio.length > 0;
  const solved = solvedCount(progress);
  const languageTasks = TASKS.filter((task) => task.language === preferredLanguage);
  const nextTask = languageTasks.find((task) => !progress.completions[task.id]);
  const languageLabel = LANGUAGE_OPTIONS.find((language) => language.id === preferredLanguage)?.label ?? preferredLanguage;
  const hasAttempts = Object.keys(progress.attempts).length > 0;
  const hasStarted = solved > 0 || hasAttempts;
  const practiceLink = nextTask ? `/practice/${nextTask.id}` : "/practice";
  const stageCount = LEVELS.length;

  const headline = solved === 0 ? "Решите первое задание" : !nextTask ? "Все доступные задачи пройдены" : "Продолжайте обучение";
  const lead =
    solved === 0
      ? `Начните с короткой задачи на ${languageLabel}. Код проверяется прямо в браузере — ошибки ничего не отнимают.`
      : !nextTask
        ? `На ${languageLabel} пока нет новых задач. Можно повторить решение или выбрать другой язык.`
        : `Следующая задача на ${languageLabel}: «${nextTask.title}». Ваш прогресс сохраняется автоматически.`;

  const checklist: [string, boolean][] = [
    ["Профиль создан", true],
    ["Запущен код с проверкой", hasAttempts],
    ["Решено первое задание", solved > 0],
    ["Добавлено описание", hasBio],
  ];

  const goals = BADGES.filter((badge) => !progress.badges[badge.id])
    .map((badge) => ({
      badge,
      ratio: Math.min(1, badge.value(progress, { hasBio }) / badge.target),
      value: Math.min(badge.value(progress, { hasBio }), badge.target),
    }))
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 3);

  const recent = [
    ...activity.map((item) => ({ id: item.id, label: activityLabels[item.kind], at: item.at })),
    ...Object.entries(progress.completions).map(([id, completion]) => ({
      id: `task-${id}`,
      label: `Решено: ${getTask(id)?.title ?? id}`,
      at: completion.at,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
      <div className="min-w-0 space-y-6">
        {/* Приветствие и кот */}
        <header className="relative min-h-[10rem] pb-2">
          <img
            src="/art/hero-cat.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-6 right-0 hidden w-[min(455px,48%)] select-none [mask-image:linear-gradient(to_right,transparent,#000_34%)] lg:block"
          />
          <p className="relative flex items-center gap-2.5 text-[15px] text-lime-active">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-lime shadow-[0_0_10px_#a3e635]" />
            Рабочее пространство
          </p>
          <h1 className="relative mt-3 break-words text-[clamp(2.4rem,4.2vw,3.4rem)] font-extrabold leading-none tracking-[-0.03em] text-white">
            Привет, <span className="text-lime">{user.nickname}</span>
          </h1>
          <p className="relative mt-4 max-w-[26rem] text-lg text-bone/80">Учись. Развивайся. Становись сильнее.</p>
        </header>

        {/* Следующий шаг */}
        <section
          aria-labelledby="next-step"
          className="relative overflow-hidden rounded-[28px] border border-lime/20 bg-[radial-gradient(90%_130%_at_100%_100%,rgba(163,230,53,.11),transparent_60%),linear-gradient(180deg,rgba(7,9,8,.45),rgba(6,7,6,.45))] px-6 py-6 shadow-[inset_0_-1px_0_rgba(196,242,79,.42),0_0_50px_rgba(163,230,53,.05)] sm:px-8 sm:py-7"
        >
          <img
            src="/art/card-code.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 hidden h-full w-auto select-none [mask-image:linear-gradient(to_right,transparent,#000_30%)] md:block"
          />
          <div className="relative max-w-[min(34rem,64%)] max-md:max-w-none">
            <div className="flex items-center gap-3 text-lime-active">
              <Icon name="bolt" size={26} />
              <span className="text-[17px] font-semibold">Следующий шаг</span>
            </div>
            <h2 id="next-step" className="mt-3 text-[clamp(1.6rem,2.6vw,2.15rem)] font-bold leading-tight tracking-tight text-white">
              {headline}
            </h2>
            <p className="mt-2.5 text-[17px] leading-relaxed text-mist">{lead}</p>
            <div className="mt-6 flex flex-wrap gap-4">
              <LinkButton to={practiceLink} size="xl" className="gap-3">
                <Icon name="play" size={18} fill="currentColor" />
                {nextTask ? (hasStarted ? "Продолжить практику" : "Начать практику") : "Открыть задачи"}
              </LinkButton>
              {!hasBio && (
                <LinkButton to="/profile#edit" variant="secondary" size="xl">
                  Заполнить профиль
                </LinkButton>
              )}
            </div>
          </div>
        </section>

        {/* Первые шаги */}
        {user.settings.showFirstSteps && (
          <section aria-label="Первые шаги" className="flex items-center gap-6 rounded-[22px] border border-line bg-graphite/45 px-6 py-4">
            <BarsGlyph size={36} className="hidden shrink-0 text-lime-active drop-shadow-[0_0_8px_rgba(163,230,53,.4)] sm:block" />
            <ul className="grid flex-1 gap-x-10 gap-y-3 text-[15px] sm:grid-cols-2">
              {checklist.map(([label, done]) => (
                <li key={label} className={`flex items-center gap-3.5 ${done ? "text-bone" : "text-mist"}`}>
                  <Check done={done} />
                  {label}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Твой прогресс */}
        <section aria-labelledby="progress-heading">
          <div className="mb-3.5 flex items-baseline justify-between gap-3">
            <h2 id="progress-heading" className="text-xl font-bold text-white">
              Твой прогресс
            </h2>
            <Link to="/profile#badges" className="text-[15px] font-medium text-lime-active hover:text-lime-soft">
              Все достижения <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div className={`${cardBase} p-5`}>
              <div className="flex gap-4">
                <BarsGlyph size={36} className="mt-1 shrink-0 text-lime-active" />
                <div className="min-w-0">
                  <p className="text-[15px] text-mist">Текущий этап</p>
                  <p className="mt-1 break-words text-[23px] font-bold leading-tight text-white">{level.name}</p>
                  <p className="mt-1 text-[15px] text-mist">
                    Этап {level.number} / {stageCount}
                  </p>
                </div>
              </div>
              <div role="img" aria-label={`Этап ${level.number} из ${stageCount}`} className="mt-5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${stageCount}, minmax(0, 1fr))` }}>
                {LEVELS.map((stage, index) => (
                  <span key={stage.name} className={`h-1.5 rounded-full ${index < level.number ? "bg-lime-deep shadow-[0_0_8px_rgba(143,194,51,.6)]" : "bg-raise"}`} />
                ))}
              </div>
            </div>
            <StatCard icon="bolt" label="Опыт" value={level.xp} note={`/ ${level.next ? level.next.min : level.xp} XP`} />
            <StatCard icon="trophy" iconClass="text-gold" label="Решено задач" value={solved} to="/profile#done" />
            <StatCard icon="calendar" iconClass="text-mist" label="Дни занятий" value={progress.activeDays.length} to="/profile#done" />
          </div>
        </section>

        {/* Ниже экрана: цели и действия */}
        <div className="grid gap-5 lg:grid-cols-2">
          <section aria-labelledby="goals-heading" className={`${cardBase} p-5`}>
            <h2 id="goals-heading" className="text-base font-semibold text-white">
              Ближайшие цели
            </h2>
            {goals.length === 0 ? (
              <p className="mt-3 text-sm text-mist">Все доступные цели выполнены.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {goals.map(({ badge, ratio, value }) => (
                  <li key={badge.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-medium">{badge.title}</p>
                      <p className="shrink-0 font-mono text-xs tabular-nums text-mist">
                        {value}/{badge.target}
                      </p>
                    </div>
                    <div className="mt-2">
                      <ProgressBar value={ratio} label={`Прогресс: ${badge.title}`} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="activity-heading" className={`${cardBase} p-5`}>
            <h2 id="activity-heading" className="text-base font-semibold text-white">
              Последние действия
            </h2>
            {recent.length === 0 ? (
              <div className="mt-3">
                <EmptyState icon="info" title="Пока ничего нет">
                  Здесь появятся решённые задания и изменения профиля.
                </EmptyState>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {recent.map((item) => (
                  <li key={item.id} className="flex items-start gap-3">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-lime-active" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{item.label}</p>
                      <p className="text-xs text-quiet">{formatDateTime(item.at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Мой профиль */}
      <aside
        aria-labelledby="profile-heading"
        className="rounded-[30px] border border-line bg-[radial-gradient(100%_40%_at_50%_0%,rgba(163,230,53,.06),transparent),linear-gradient(180deg,rgba(15,17,16,.5),rgba(10,11,11,.5))] p-7 shadow-[0_0_60px_rgba(163,230,53,.04)] xl:mt-1"
      >
        <div className="flex items-center justify-between">
          <h2 id="profile-heading" className="text-xl font-bold text-white">
            Мой профиль
          </h2>
          <Link to="/profile#settings" aria-label="Настройки профиля" className="flex size-9 items-center justify-center rounded-full text-mist transition-colors hover:bg-raise hover:text-lime-active">
            <Icon name="gear" size={20} />
          </Link>
        </div>

        <div className="mt-6 flex flex-col items-center text-center">
          <span className="relative">
            <span
              aria-hidden="true"
              className="flex size-[100px] items-center justify-center rounded-full border border-lime/20 bg-[#18240f] text-[44px] font-bold text-lime-active shadow-[0_0_30px_rgba(163,230,53,.12)]"
            >
              {(Array.from(user.nickname.trim())[0] ?? "?").toUpperCase()}
            </span>
            <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 size-3.5 rounded-full border-2 border-[#0d0f0e] bg-[#92d32f]" />
          </span>
          <p className="mt-4 max-w-full truncate text-[22px] font-bold text-white">{user.nickname}</p>
          <p className="mt-1 max-w-full truncate text-[15px] text-mist">{user.email}</p>
        </div>

        <dl className="mt-6 grid grid-cols-3 divide-x divide-line border-t border-line pt-5">
          <div className="min-w-0 pr-3">
            <dt className="text-sm text-mist">Этап</dt>
            <dd className="mt-2 text-base font-bold leading-tight text-white">{level.name}</dd>
          </div>
          <div className="min-w-0 px-3 text-center">
            <dt className="text-sm text-mist">XP</dt>
            <dd className="mt-2 text-xl font-bold tabular-nums text-white">{level.xp}</dd>
          </div>
          <div className="min-w-0 pl-3">
            <dt className="text-sm text-mist">Рейтинг</dt>
            <dd
              className="mt-2 flex items-center gap-1.5 text-xl font-bold tabular-nums text-white"
              title="Стартовый рейтинг. Он начнёт меняться вместе с соревнованиями — раздел в разработке."
            >
              <Icon name="trophy" size={20} className="shrink-0 text-gold" />
              {STARTING_RATING}
            </dd>
          </div>
        </dl>

        <dl className="mt-5 space-y-3 border-t border-line pt-5 text-[15px]">
          <div className="flex justify-between gap-4">
            <dt className="text-mist">ID</dt>
            <dd className="truncate font-semibold tabular-nums text-white">{user.id}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 text-mist">С нами с</dt>
            <dd className="text-right font-semibold text-white">{formatDate(user.createdAt)}</dd>
          </div>
        </dl>

        <div className="mt-5 border-t border-line pt-5">
          <h3 className="text-[17px] font-bold text-white">О себе</h3>
          <p className="mt-2 line-clamp-4 text-[15px] leading-relaxed text-mist">{hasBio ? user.bio : "Расскажите о себе и своих целях в обучении."}</p>
        </div>

        <div className="mt-6 space-y-3">
          <LinkButton to="/profile#edit" variant="soft" size="xl" block>
            <Icon name="edit" size={19} />
            Редактировать
          </LinkButton>
          <LinkButton to="/profile" variant="secondary" size="xl" block>
            Открыть профиль
          </LinkButton>
        </div>
      </aside>
    </div>
  );
}
