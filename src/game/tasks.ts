import type { TaskLevelId } from "./levels";
import type { ProgrammingLanguage } from "./languages";
import { PYTHON_TASKS } from "./tasks.python";

/**
 * Задания. Чтобы добавить новое, допишите объект в TASKS:
 * проверка идёт по тестам (args -> expected), без участия ИИ и сервера.
 * Сложность определяет XP; уровни (src/game/rules.ts) подстраиваются под сумму XP.
 */
export interface TestCase {
  args: unknown[];
  expected: unknown;
}

export type Difficulty = 1 | 2 | 3;

export interface Task {
  id: string;
  language: ProgrammingLanguage;
  /** Уровень задачи (см. levels.ts). Если не указан, это тренажёр (уровень 1). */
  level?: TaskLevelId;
  title: string;
  topic: string;
  difficulty: Difficulty;
  summary: string;
  statement: string[];
  fnName: string;
  starter: string;
  tests: TestCase[];
  hints: string[];
}

export const XP_BY_DIFFICULTY: Record<Difficulty, number> = { 1: 10, 2: 20, 3: 35 };

function fizzBuzz(n: number): string[] {
  const out: string[] = [];
  for (let i = 1; i <= n; i++) out.push(i % 15 === 0 ? "FizzBuzz" : i % 3 === 0 ? "Fizz" : i % 5 === 0 ? "Buzz" : String(i));
  return out;
}

export const TASKS: Task[] = [
  {
    id: "greet",
    language: "javascript",
    title: "Приветствие",
    topic: "Строки",
    difficulty: 1,
    summary: "Вернуть строку с именем.",
    statement: [
      "Напишите функцию greet(name), которая возвращает строку вида «Привет, Аня!».",
      "Имя приходит параметром. Восклицательный знак в конце обязателен.",
    ],
    fnName: "greet",
    starter: "function greet(name) {\n  // верните строку здесь\n}\n",
    tests: [
      { args: ["Аня"], expected: "Привет, Аня!" },
      { args: ["мир"], expected: "Привет, мир!" },
    ],
    hints: ['Строки склеиваются плюсом: "Привет, " + name.', "Можно использовать шаблонную строку с обратными кавычками и ${name}."],
  },
  {
    id: "sum",
    language: "javascript",
    title: "Сумма двух чисел",
    topic: "Числа",
    difficulty: 1,
    summary: "Сложить два числа.",
    statement: ["Напишите функцию sum(a, b), которая возвращает сумму двух чисел."],
    fnName: "sum",
    starter: "function sum(a, b) {\n  // верните сумму\n}\n",
    tests: [
      { args: [2, 3], expected: 5 },
      { args: [-1, 1], expected: 0 },
      { args: [0, 0], expected: 0 },
    ],
    hints: ["Слово return отдаёт результат из функции.", "Нужно вернуть a + b."],
  },
  {
    id: "is-even",
    language: "javascript",
    title: "Чётное или нет",
    topic: "Условия",
    difficulty: 1,
    summary: "Проверить, чётное ли число.",
    statement: ["Напишите функцию isEven(n), которая возвращает true для чётного числа и false для нечётного."],
    fnName: "isEven",
    starter: "function isEven(n) {\n  // верните true или false\n}\n",
    tests: [
      { args: [4], expected: true },
      { args: [7], expected: false },
      { args: [0], expected: true },
      { args: [-2], expected: true },
    ],
    hints: ["Оператор % возвращает остаток от деления.", "Чётное число делится на 2 без остатка: n % 2 === 0."],
  },
  {
    id: "max-of-array",
    language: "javascript",
    title: "Максимум в массиве",
    topic: "Массивы и циклы",
    difficulty: 2,
    summary: "Найти наибольшее число.",
    statement: ["Напишите функцию maxOfArray(nums), которая возвращает наибольшее число в непустом массиве."],
    fnName: "maxOfArray",
    starter: "function maxOfArray(nums) {\n  // пройдите по массиву и найдите максимум\n}\n",
    tests: [
      { args: [[1, 5, 3]], expected: 5 },
      { args: [[-2, -9]], expected: -2 },
      { args: [[7]], expected: 7 },
    ],
    hints: ["Заведите переменную для текущего максимума и обновляйте её в цикле.", "Начните с первого элемента: let max = nums[0]."],
  },
  {
    id: "count-vowels",
    language: "javascript",
    title: "Гласные буквы",
    topic: "Строки и циклы",
    difficulty: 2,
    summary: "Посчитать гласные в строке.",
    statement: [
      "Напишите функцию countVowels(s), которая возвращает количество гласных букв в строке.",
      "Гласные: а е ё и о у ы э ю я и латинские a e i o u. Регистр не важен.",
    ],
    fnName: "countVowels",
    starter: "function countVowels(s) {\n  // верните количество гласных\n}\n",
    tests: [
      { args: ["программа"], expected: 3 },
      { args: ["Hello"], expected: 2 },
      { args: [""], expected: 0 },
      { args: ["ЁЛКА"], expected: 2 },
      { args: ["Привет, мир!"], expected: 3 },
    ],
    hints: ["Приведите строку к нижнему регистру: s.toLowerCase().", 'Заведите строку с гласными и проверяйте букву через "аеёиоуыэюяaeiou".includes(ch).'],
  },
  {
    id: "reverse-string",
    language: "javascript",
    title: "Строка наоборот",
    topic: "Строки",
    difficulty: 2,
    summary: "Перевернуть строку.",
    statement: ["Напишите функцию reverseString(s), которая возвращает строку, записанную в обратном порядке."],
    fnName: "reverseString",
    starter: "function reverseString(s) {\n  // верните перевёрнутую строку\n}\n",
    tests: [
      { args: ["abc"], expected: "cba" },
      { args: ["привет"], expected: "тевирп" },
      { args: [""], expected: "" },
      { args: ["a"], expected: "a" },
    ],
    hints: ["Строку можно обойти циклом с конца к началу.", 'Или так: s.split("").reverse().join("").'],
  },
  {
    id: "sum-even",
    language: "javascript",
    title: "Сумма чётных",
    topic: "Массивы и условия",
    difficulty: 3,
    summary: "Сложить только чётные числа.",
    statement: ["Напишите функцию sumEven(nums), которая возвращает сумму чётных чисел массива. Для пустого массива верните 0."],
    fnName: "sumEven",
    starter: "function sumEven(nums) {\n  // сложите только чётные числа\n}\n",
    tests: [
      { args: [[1, 2, 3, 4]], expected: 6 },
      { args: [[]], expected: 0 },
      { args: [[2, 2, 2]], expected: 6 },
      { args: [[-2, 3]], expected: -2 },
    ],
    hints: ["Понадобятся цикл, условие и переменная-накопитель.", "Условие из задачи «Чётное или нет» подойдёт и здесь."],
  },
  {
    id: "fizz-buzz",
    language: "javascript",
    title: "Fizz Buzz",
    topic: "Циклы и условия",
    difficulty: 3,
    summary: "Классическая задача на циклы.",
    statement: [
      "Напишите функцию fizzBuzz(n), которая возвращает массив строк от 1 до n.",
      "Если число делится на 3, вместо него «Fizz»; на 5 — «Buzz»; на 3 и на 5 одновременно — «FizzBuzz». Остальные числа записываются строкой.",
    ],
    fnName: "fizzBuzz",
    starter: "function fizzBuzz(n) {\n  const result = [];\n  // заполните массив\n  return result;\n}\n",
    tests: [
      { args: [5], expected: ["1", "2", "Fizz", "4", "Buzz"] },
      { args: [3], expected: ["1", "2", "Fizz"] },
      { args: [15], expected: fizzBuzz(15) },
      { args: [0], expected: [] },
    ],
    hints: ["Сначала проверяйте деление на 15, потом на 3 и на 5.", "Число в строку превращает String(i)."],
  },
  ...PYTHON_TASKS,
];

export const taskLevel = (task: Task): TaskLevelId => task.level ?? 1;
export const getTask = (id: string): Task | undefined => TASKS.find((t) => t.id === id);
export const MAX_XP = TASKS.reduce((sum, t) => sum + XP_BY_DIFFICULTY[t.difficulty], 0);
