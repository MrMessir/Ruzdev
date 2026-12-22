import type { ProgrammingLanguage } from "../game/languages";

function pyRepr(value: unknown): string {
  if (value === null || value === undefined) return "None";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(pyRepr).join(", ")}]`;
  if (typeof value === "object") {
    return `{${Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => `${JSON.stringify(key)}: ${pyRepr(item)}`)
      .join(", ")}}`;
  }
  return String(value);
}

/** Значение так, как его записали бы на этом языке: True/None в Python, true/null в JavaScript. */
export function fmtValue(language: ProgrammingLanguage, value: unknown): string {
  return language === "python" ? pyRepr(value) : (JSON.stringify(value) ?? "undefined");
}

/** `raw` — результат решения в виде JSON-строки (так его отдают воркеры). */
export function fmtGot(language: ProgrammingLanguage, raw: string): string {
  try {
    return fmtValue(language, JSON.parse(raw));
  } catch {
    return raw;
  }
}

export function fmtCall(language: ProgrammingLanguage, fnName: string, args: unknown[]): string {
  return `${fnName}(${args.map((arg) => fmtValue(language, arg)).join(", ")})`;
}

const TOKEN = /[A-Za-z_]\w*\([^()]*\)|\b(?:True|False|None)\b|\[[^\]]*\]|\{[^}]*\}/g;

/** Делит текст условия на обычный текст и «кодовые» фрагменты: вызовы функций, списки, словари, True/False/None. */
export function splitStatement(text: string): { code: boolean; text: string }[] {
  const parts: { code: boolean; text: string }[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ code: false, text: text.slice(last, index) });
    parts.push({ code: true, text: match[0] });
    last = index + match[0].length;
  }
  if (last < text.length) parts.push({ code: false, text: text.slice(last) });
  return parts;
}
