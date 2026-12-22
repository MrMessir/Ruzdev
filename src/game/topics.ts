import type { IconName } from "../components/iconPaths";

/** Иконка темы. Подбирается по ключевому слову, чтобы работали и «Строки и циклы», и «Массивы и условия». */
const TOPIC_ICONS: [keyword: string, icon: IconName][] = [
  ["Алгоритм", "flow"],
  ["Словар", "braces"],
  ["Строк", "quote"],
  ["Списк", "list"],
  ["Массив", "list"],
  ["Цикл", "repeat"],
  ["Условия", "branch"],
  ["Числ", "hash"],
];

export function topicIcon(topic: string): IconName {
  return TOPIC_ICONS.find(([keyword]) => topic.includes(keyword))?.[1] ?? "flow";
}
