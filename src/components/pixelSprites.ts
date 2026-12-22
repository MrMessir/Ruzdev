/**
 * Пиксельный кот RUZDEV (24×24). Рисуется зеркально: ниже описана левая половина (12 колонок),
 * правая получается отражением, поэтому кот всегда симметричен. Настроение меняет только глаза.
 *
 * Буквы: K контур, C шерсть, F светлая шерсть, D тень, P внутреннее ухо, E глаза (лайм), H блик,
 * I зрачок, N нос, M ротик, W усы, T ошейник, G бирка. «.» — пусто.
 */
export type CatMood = "awake" | "happy" | "sleep";

export const PIXEL_COLORS: Record<string, string> = {
  K: "#0b0d0c",
  C: "#2e3431",
  F: "#454e48",
  D: "#1d2220",
  P: "#8fc233",
  E: "#a3e635",
  H: "#ffffff",
  I: "#0b0d0c",
  N: "#f9a8d4",
  M: "#9aa39d",
  W: "#8b948e",
  T: "#a3e635",
  G: "#fbbf24",
};

const HALF = [
  "............",
  "...KK.......",
  "..KFFK......",
  "..KFPFK.....",
  "..KFPPFK....",
  "..KFPPPFKKKK",
  "..KFFFFFFFFF",
  ".KFFFFFFFFFF",
  ".KFFCCCCCCCC",
  ".KCCCCCCCCCC", // 9..12 — глаза
  ".KCCCCCCCCCC",
  ".KCCCCCCCCCC",
  ".KCCCCCCCCCC",
  ".KCWWCCCCNNN",
  ".KFFCCCCCCCN",
  ".KCWWCCCCCCM",
  ".KCCCCCCCMMC",
  "..KCCCCCCCCC",
  "..KKDDDDDDDD",
  "....KTTTTTTT",
  "....KCCCCCCG",
  "....KCCFFFFF",
  "....KFFFFFFK",
  "....KKKKKKKK",
];

const EYES: Record<CatMood, string[]> = {
  awake: [".EE.", "EHIE", "EIIE", ".EE."],
  happy: ["....", ".EE.", "E..E", "...."],
  sleep: ["....", "....", "EEEE", "...."],
};

export function catRows(mood: CatMood): string[] {
  const half = HALF.map((row) => row.split(""));
  EYES[mood].forEach((eye, i) => [...eye].forEach((ch, j) => (half[9 + i][5 + j] = ch === "." ? "C" : ch)));
  return half.map((row) => row.join("") + [...row].reverse().join(""));
}

/** Группируем клетки по цвету (а не по букве): разные буквы с одним цветом сливаются в один path. */
export function buildPaths(rows: readonly string[]): { color: string; d: string }[] {
  const byColor = new Map<string, string>();
  rows.forEach((row, y) =>
    [...row].forEach((char, x) => {
      if (char === "." || char === " ") return;
      const color = PIXEL_COLORS[char] ?? "currentColor";
      byColor.set(color, `${byColor.get(color) ?? ""}M${x} ${y}h1v1h-1z`);
    }),
  );
  return [...byColor].map(([color, d]) => ({ color, d }));
}
