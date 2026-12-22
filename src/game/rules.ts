/**
 * Правила игровой механики. Принципы:
 *  - XP начисляется один раз, за первое решение задания;
 *  - ошибки и пропуски ничего не отнимают, этап никогда не понижается;
 *  - XP считается из списка решённых заданий, а не хранится отдельно.
 */
import { TASKS, XP_BY_DIFFICULTY, getTask } from "./tasks";

export interface Completion {
  at: string; // ISO
  attempts: number; // сколько попыток понадобилось
}

export interface Progress {
  completions: Record<string, Completion>;
  attempts: Record<string, number>;
  badges: Record<string, string>; // id значка -> когда получен
  activeDays: string[]; // YYYY-MM-DD, дни с хотя бы одной попыткой
}

/**
 * Стартовый рейтинг, который показывает карточка профиля. Пока это константа:
 * ничто в приложении его не меняет (соревнования ещё в разработке).
 */
export const STARTING_RATING = 1200;

export const emptyProgress = (): Progress => ({ completions: {}, attempts: {}, badges: {}, activeDays: [] });

export const solvedCount = (p: Progress) => Object.keys(p.completions).filter((id) => getTask(id)).length;

export function totalXp(p: Progress): number {
  return Object.keys(p.completions).reduce((sum, id) => {
    const task = getTask(id);
    return task ? sum + XP_BY_DIFFICULTY[task.difficulty] : sum;
  }, 0);
}

const languages = [...new Set(TASKS.map((task) => task.language))];
const tasksOf = (language: string) => TASKS.filter((task) => task.language === language);

/**
 * Сколько XP даёт полное прохождение самого большого курса (одного языка).
 * Последний этап открывается, когда пройден весь курс на одном языке, поэтому
 * ученик, который учит только Python, тоже может дойти до конца.
 */
export const COURSE_XP = Math.max(...languages.map((language) => tasksOf(language).reduce((sum, task) => sum + XP_BY_DIFFICULTY[task.difficulty], 0)));
const share = (part: number) => Math.round((COURSE_XP * part) / 5) * 5;

export const LEVELS: { min: number; name: string }[] = [
  { min: 0, name: "Первые шаги" },
  { min: share(0.1), name: "Разогрев" },
  { min: share(0.3), name: "Основы" },
  { min: share(0.6), name: "Уверенный новичок" },
  { min: COURSE_XP, name: "Первый круг пройден" },
];

export interface LevelInfo {
  number: number;
  name: string;
  xp: number;
  next: { name: string; min: number } | null;
  progress: number; // 0..1 до следующего этапа
  remaining: number;
}

export function levelInfo(xp: number): LevelInfo {
  let index = 0;
  LEVELS.forEach((l, i) => {
    if (xp >= l.min) index = i;
  });
  const current = LEVELS[index];
  const next = LEVELS[index + 1] ?? null;
  return {
    number: index + 1,
    name: current.name,
    xp,
    next: next ? { name: next.name, min: next.min } : null,
    progress: next ? Math.min(1, (xp - current.min) / (next.min - current.min)) : 1,
    remaining: next ? next.min - xp : 0,
  };
}

export interface BadgeContext {
  hasBio: boolean;
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  target: number;
  value: (p: Progress, ctx: BadgeContext) => number;
}

/** Лучший результат по одному языку: так значки доступны и тем, кто учит только один язык. */
const bestByLanguage = (p: Progress, pick: (task: (typeof TASKS)[number]) => boolean) =>
  Math.max(...languages.map((language) => tasksOf(language).filter((task) => pick(task) && p.completions[task.id]).length));
const largestCourse = (pick: (task: (typeof TASKS)[number]) => boolean) => Math.max(...languages.map((language) => tasksOf(language).filter(pick).length));

export const BADGES: BadgeDef[] = [
  {
    id: "first_run",
    title: "Первый запуск",
    description: "Запустил код с проверкой.",
    target: 1,
    value: (p) => Object.values(p.attempts).reduce((a, b) => a + b, 0),
  },
  { id: "first_solve", title: "Первое решение", description: "Решил первое задание.", target: 1, value: (p) => solvedCount(p) },
  {
    id: "persistence",
    title: "Упорство",
    description: "Решил задание не с первой попытки. Так и учатся.",
    target: 1,
    value: (p) => (Object.values(p.completions).some((c) => c.attempts >= 3) ? 1 : 0),
  },
  { id: "three_solved", title: "Разогнался", description: "Решил три задания.", target: 3, value: (p) => solvedCount(p) },
  {
    id: "all_easy",
    title: "Лёгкие пройдены",
    description: "Решил все задания начального уровня на одном языке.",
    target: largestCourse((task) => task.difficulty === 1),
    value: (p) => bestByLanguage(p, (task) => task.difficulty === 1),
  },
  { id: "profile_filled", title: "Рассказал о себе", description: "Заполнил описание профиля.", target: 1, value: (_p, c) => (c.hasBio ? 1 : 0) },
  {
    id: "all_solved",
    title: "Первый круг",
    description: "Прошёл все задания одного языка.",
    target: largestCourse(() => true),
    value: (p) => bestByLanguage(p, () => true),
  },
];

/** Возвращает новый прогресс и список только что полученных значков. */
export function awardBadges(p: Progress, ctx: BadgeContext, now = new Date().toISOString()) {
  const badges = { ...p.badges };
  const earned: BadgeDef[] = [];
  for (const b of BADGES) {
    if (!badges[b.id] && b.value(p, ctx) >= b.target) {
      badges[b.id] = now;
      earned.push(b);
    }
  }
  return { progress: { ...p, badges }, earned };
}
