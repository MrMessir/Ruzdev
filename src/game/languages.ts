export type ProgrammingLanguage = "javascript" | "python";

export const LANGUAGE_OPTIONS: {
  id: ProgrammingLanguage | "java" | "cpp" | "csharp" | "go";
  label: string;
  shortLabel: string;
  available: boolean;
}[] = [
  { id: "javascript", label: "JavaScript", shortLabel: "JS", available: true },
  { id: "python", label: "Python", shortLabel: "PY", available: true },
  { id: "java", label: "Java", shortLabel: "Java", available: false },
  { id: "cpp", label: "C++", shortLabel: "C++", available: false },
  { id: "csharp", label: "C#", shortLabel: "C#", available: false },
  { id: "go", label: "Go", shortLabel: "Go", available: false },
];

export function isProgrammingLanguage(value: unknown): value is ProgrammingLanguage {
  return value === "javascript" || value === "python";
}
