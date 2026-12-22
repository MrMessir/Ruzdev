import type { ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { LinkButton } from "../components/Button";
import { ProgressBar } from "../components/game";
import { BarsGlyph, Icon, type IconName } from "../components/Icons";
import { LanguagePicker } from "../components/LanguagePicker";
import { useGame } from "../game/GameContext";
import { LANGUAGE_OPTIONS } from "../game/languages";
import { TASKS } from "../game/tasks";
import { PublicLayout } from "../layouts/PublicLayout";
import { Link } from "../lib/router";
import { pluralize } from "../lib/format";
import { usePageTitle } from "../lib/usePageTitle";

const kw = "text-lime-active";
const jsCount = TASKS.filter((task) => task.language === "javascript").length;
const pyCount = TASKS.filter((task) => task.language === "python").length;
const card = "rounded-[28px] border border-line bg-graphite";
const glowCard =
  "rounded-[28px] border border-lime/20 bg-[radial-gradient(90%_130%_at_100%_100%,rgba(163,230,53,.11),transparent_60%),linear-gradient(180deg,#080a08,#060706)] shadow-[inset_0_-1px_0_rgba(196,242,79,.38),0_0_50px_rgba(163,230,53,.05)]";

function Pill({ children, tone = "muted" }: { children: ReactNode; tone?: "lime" | "muted" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${
        tone === "lime" ? "border-lime/25 bg-forest/70 text-lime" : "border-line bg-raise text-mist"
      }`}
    >
      {children}
    </span>
  );
}

function IconTile({ name }: { name: IconName }) {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-lime/15 bg-forest/60 text-lime-active">
      <Icon name={name} size={24} />
    </span>
  );
}

/** Что делать дальше: общая логика для кнопок на лендинге. */
function useResume() {
  const { user, preferredLanguage } = useAuth();
  const { progress, level } = useGame();
  const solved = Object.keys(progress.completions).length;
  const hasStarted = solved > 0 || Object.keys(progress.attempts).length > 0;
  const nextTask = TASKS.filter((t) => t.language === preferredLanguage).find((t) => !progress.completions[t.id]);
  const languageLabel = LANGUAGE_OPTIONS.find((l) => l.id === preferredLanguage)?.label ?? preferredLanguage;
  return {
    user,
    level,
    nextTask,
    languageLabel,
    practiceLink: nextTask ? `/practice/${nextTask.id}` : "/practice",
    practiceLabel: !nextTask ? "Открыть задачи" : hasStarted ? "Продолжить практику" : "Начать практику",
  };
}

/** Декоративный пример оформления задачи. Это не реальная задача и не результат пользователя. */
function TaskWindow() {
  return (
    <figure className="w-full">
      <div className={`${glowCard} overflow-hidden`}>
        <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
          <span className="size-2.5 rounded-full bg-lime-active" />
          <span className="size-2.5 rounded-full bg-line" />
          <span className="size-2.5 rounded-full bg-line" />
          <span className="ml-3 truncate text-sm text-mist">sumEven.js — пример задачи</span>
        </div>
        <pre className="overflow-x-auto px-6 py-5 font-mono text-[13px] leading-7 text-bone sm:text-sm">
          <code>
            <span className="text-mist">{"// Верните сумму чётных чисел массива"}</span>
            {"\n"}
            <span className={kw}>function</span> sumEven(nums) {"{"}
            {"\n  "}
            <span className={kw}>let</span> total = 0;
            {"\n  "}
            <span className={kw}>for</span> (<span className={kw}>const</span> n <span className={kw}>of</span> nums) {"{"}
            {"\n    "}
            <span className={kw}>if</span> (n % 2 === 0) total += n;
            {"\n  }\n  "}
            <span className={kw}>return</span> total;
            {"\n}"}
            <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-blink bg-lime-active" aria-hidden="true" />
          </code>
        </pre>
        <div className="border-t border-line bg-raise/50 px-6 py-4 text-sm">
          <p className="font-semibold text-white">Пример проверки</p>
          <p className="mt-1 font-mono text-[13px] text-mist">sumEven([1, 2, 3, 4]) должен вернуть 6</p>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-mist">Так выглядит задача. Выберите JavaScript или Python и начните практиковаться.</figcaption>
    </figure>
  );
}

/** Для вошедшего пользователя: вместо примера — его прогресс и следующая задача. */
function ResumeCard() {
  const { user, level, nextTask, languageLabel, practiceLink } = useResume();
  if (!user) return null;
  return (
    <section aria-labelledby="resume-heading" className={`${glowCard} p-6 sm:p-7`}>
      <p id="resume-heading" className="flex items-center gap-2.5 text-[15px] text-lime-active">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-lime shadow-[0_0_10px_#a3e635]" />С возвращением, <span className="font-semibold">{user.nickname}</span>
      </p>
      <div className="mt-6 flex items-center gap-4">
        <BarsGlyph size={36} className="shrink-0 text-lime-active" />
        <div className="min-w-0">
          <p className="text-sm text-mist">Текущий этап</p>
          <p className="truncate text-2xl font-bold text-white">{level.name}</p>
        </div>
        <p className="ml-auto shrink-0 text-right">
          <span className="block text-3xl font-bold tabular-nums text-white">{level.xp}</span>
          <span className="text-xs text-mist">XP</span>
        </p>
      </div>
      <div className="mt-5">
        <ProgressBar value={level.progress} label="Прогресс до следующего этапа" />
        <p className="mt-2 text-sm text-mist">{level.next ? `До этапа «${level.next.name}» ещё ${level.remaining} XP` : "Пройдены все этапы текущей версии"}</p>
      </div>
      <Link
        to={practiceLink}
        className="group mt-6 flex items-center gap-4 rounded-2xl border border-line bg-coal/70 p-4 transition-colors hover:border-lime-active/50"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-forest/60 text-lime-active">
          <Icon name="code" size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-mist">{nextTask ? `Следующая задача · ${languageLabel}` : "Практика"}</span>
          <span className="block truncate font-semibold text-white">{nextTask ? nextTask.title : "Все доступные задачи пройдены"}</span>
        </span>
        <Icon name="chevron" size={20} className="shrink-0 text-mist transition-transform group-hover:translate-x-0.5 group-hover:text-lime-active" />
      </Link>
    </section>
  );
}

function Hero() {
  const { user, practiceLink, practiceLabel } = useResume();
  return (
    <section className="relative overflow-hidden border-b border-line bg-[radial-gradient(55%_75%_at_85%_30%,rgba(163,230,53,.08),transparent)]">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1fr_0.95fr] lg:py-20">
        <div>
          <p className="flex items-center gap-2.5 text-[15px] text-lime-active">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-lime shadow-[0_0_10px_#a3e635]" />
            Практика программирования
          </p>
          <h1 className="mt-5 max-w-2xl text-[clamp(2.4rem,5vw,3.8rem)] font-extrabold leading-[1.05] tracking-[-0.035em] text-white">
            Учись писать код
            <br />
            <span className="text-lime">через практику.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-mist">
            Разбирай основы программирования по шагам: решай задачи, проверяй решения и сохраняй прогресс.
          </p>
          <div className="mt-9 flex flex-col gap-4 sm:flex-row">
            {user ? (
              <>
                <LinkButton to={practiceLink} size="xl" className="gap-3">
                  <Icon name="play" size={18} fill="currentColor" />
                  {practiceLabel}
                </LinkButton>
                <LinkButton to="/app" variant="secondary" size="xl">
                  Мой прогресс
                </LinkButton>
              </>
            ) : (
              <>
                <LinkButton to="/register" size="xl">
                  Начать бесплатно
                </LinkButton>
                <LinkButton to="/login" variant="secondary" size="xl">
                  Войти
                </LinkButton>
              </>
            )}
          </div>
          <div className="mt-8 max-w-md">
            <LanguagePicker />
          </div>
          <p className="mt-6 max-w-xl text-sm leading-relaxed text-mist">
            Сейчас доступны JavaScript ({jsCount} {pluralize(jsCount, "задача", "задачи", "задач")}) и Python ({pyCount} {pluralize(pyCount, "задача", "задачи", "задач")}) с XP, этапами и значками. Соревнования и Fake Freelance в разработке.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[520px] pt-[55%] lg:justify-self-end">
          <img
            src="/art/hero-cat.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 w-[88%] select-none [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,#000_30%),linear-gradient(to_bottom,transparent,#000_18%)]"
          />
          <div className="relative">{user ? <ResumeCard /> : <TaskWindow />}</div>
        </div>
      </div>
    </section>
  );
}

function Pillars() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
      <h2 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">Обучение, построенное вокруг практики</h2>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-mist">Начни с небольших задач, увидь результат проверки и возвращайся к следующему шагу.</p>

      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        <article id="practice" className={`${glowCard} scroll-mt-24 p-7 lg:col-span-2 lg:p-8`}>
          <div className="flex items-center gap-4">
            <IconTile name="code" />
            <h3 className="text-2xl font-bold text-white">Практика</h3>
            <span className="ml-auto">
              <Pill tone="lime">JavaScript и Python</Pill>
            </span>
          </div>
          <p className="mt-5 max-w-lg leading-relaxed text-mist">
            Короткие задачи с понятным условием и проверкой решения. Ошибки помогают учиться и не уменьшают прогресс.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2.5">
            {[`JavaScript — ${jsCount} ${pluralize(jsCount, "задача", "задачи", "задач")}`, `Python — ${pyCount} ${pluralize(pyCount, "задача", "задачи", "задач")}`, "Строки, числа, списки и словари", "Java, C++, C# и Go — скоро"].map((t) => (
              <li key={t} className="flex items-center gap-2.5 rounded-full border border-line bg-coal/60 px-4 py-2 text-sm text-bone">
                <span className="size-1.5 shrink-0 rounded-full bg-lime-active" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </article>

        <article id="contests" className={`${card} scroll-mt-24 p-7 lg:p-8`}>
          <div className="flex items-center gap-4">
            <IconTile name="trophy" />
            <h3 className="text-2xl font-bold text-white">Соревнования</h3>
          </div>
          <div className="mt-4">
            <Pill>Скоро</Pill>
          </div>
          <p className="mt-4 leading-relaxed text-mist">Раздел с контестами пока в разработке. Доступные задачи уже можно решать в практике.</p>
        </article>

        <article id="projects" className={`${card} scroll-mt-24 p-7 lg:col-span-3 lg:p-8`}>
          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <div className="flex items-center gap-4">
                <IconTile name="briefcase" />
                <h3 className="text-2xl font-bold text-white">Учебные проекты: Fake Freelance</h3>
              </div>
              <div className="mt-4">
                <Pill>В разработке</Pill>
              </div>
              <p className="mt-4 max-w-lg leading-relaxed text-mist">
                Раздел будущих учебных проектов ещё в разработке. Он будет тренировать работу по техническим заданиям; реальные заказы и оплата не предусмотрены.
              </p>
            </div>
            <dl className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-coal/60 text-sm">
              {[
                ["Формат", "Учебные проекты"],
                ["Практика", "Работа по техническому заданию"],
                ["Доступность", "Раздел в разработке"],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:gap-6">
                  <dt className="w-28 shrink-0 text-mist">{k}</dt>
                  <dd className="text-bone">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </article>
      </div>
    </section>
  );
}

const steps = [
  { title: "Создай профиль", text: "Зарегистрируйся: профиль и настройки сохраняются на сервере." },
  { title: "Открой практику", text: "Выбери JavaScript или Python и решай задачи с проверкой прямо в браузере." },
  { title: "Отслеживай прогресс", text: "Первые решения начисляют XP и открывают этапы и значки." },
  { title: "Портфолио — позже", text: "Раздел Fake Freelance с учебными проектами пока в разработке." },
];

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-16 border-y border-line bg-sidebar">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Как устроено обучение</h2>
        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className={`${card} p-6`}>
              <span className="flex size-11 items-center justify-center rounded-full border border-lime/25 bg-forest/70 text-lg font-bold text-lime-active">{i + 1}</span>
              <h3 className="mt-5 text-lg font-semibold text-white">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-mist">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function CallToAction() {
  const { user, practiceLink, practiceLabel } = useResume();
  return (
    <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
      <div className={`${glowCard} relative overflow-hidden rounded-[32px] px-7 py-10 sm:px-12 sm:py-14`}>
        <img
          src="/art/card-code.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 hidden h-full w-auto select-none [mask-image:linear-gradient(to_right,transparent,#000_30%)] md:block"
        />
        <div className="relative max-w-[min(38rem,64%)] max-md:max-w-none">
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">Начни решать задачи и отслеживай свой прогресс</h2>
          <p className="mt-4 text-lg leading-relaxed text-mist">Регистрация бесплатна. Решения и прогресс синхронизируются с профилем.</p>
          <div className="mt-8 flex flex-col gap-4 sm:flex-row">
            {user ? (
              <>
                <LinkButton to={practiceLink} size="xl" className="gap-3">
                  <Icon name="play" size={18} fill="currentColor" />
                  {practiceLabel}
                </LinkButton>
                <LinkButton to="/app" variant="secondary" size="xl">
                  Мой прогресс
                </LinkButton>
              </>
            ) : (
              <>
                <LinkButton to="/register" size="xl">
                  Начать бесплатно
                </LinkButton>
                <LinkButton to="/login" variant="secondary" size="xl">
                  Уже есть профиль? Войти
                </LinkButton>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Landing() {
  usePageTitle("");
  return (
    <PublicLayout>
      <Hero />
      <Pillars />
      <HowItWorks />
      <CallToAction />
    </PublicLayout>
  );
}
