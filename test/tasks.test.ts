import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { COURSE_XP, LEVELS, awardBadges, emptyProgress, levelInfo, totalXp } from "../src/game/rules";
import { ICON_PATHS } from "../src/components/iconPaths";
import { TASK_LEVELS } from "../src/game/levels";
import { TASKS, XP_BY_DIFFICULTY, taskLevel, type Task } from "../src/game/tasks";
import { topicIcon } from "../src/game/topics";
import { buildPaths, catRows, type CatMood } from "../src/components/pixelSprites";
import { fmtGot, fmtValue, splitStatement } from "../src/lib/taskFormat";

const solutions = JSON.parse(readFileSync(new URL("./python-solutions.json", import.meta.url), "utf8")) as Record<string, string>;

// Та же логика сравнения, что в src/game/python.worker.ts: по JSON с сортировкой ключей.
const HARNESS = `
import json, sys
data = json.load(sys.stdin)
namespace = {}
try:
    exec(compile(data["code"], "<solution>", "exec"), namespace)
except Exception as error:
    print(json.dumps({"status": "error", "message": str(error)}))
    sys.exit(0)
function = namespace.get(data["fn"])
if not callable(function):
    print(json.dumps({"status": "missing_function"}))
    sys.exit(0)
results = []
for case in data["tests"]:
    try:
        dump = lambda value: json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)
        results.append(dump(function(*case["args"])) == dump(case["expected"]))
    except Exception:
        results.append(False)
print(json.dumps({"status": "ok", "results": results}))
`;

const hasPython = spawnSync("python3", ["--version"]).status === 0;

function runPython(task: Task, code: string): boolean[] {
  const run = spawnSync("python3", ["-c", HARNESS], { input: JSON.stringify({ code, fn: task.fnName, tests: task.tests }), encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const response = JSON.parse(run.stdout) as { status: string; results?: boolean[]; message?: string };
  assert.equal(response.status, "ok", `${task.id}: ${response.status} ${response.message ?? ""}`);
  return response.results ?? [];
}

test("tasks have unique ids and a consistent structure", () => {
  assert.equal(new Set(TASKS.map((task) => task.id)).size, TASKS.length);
  for (const task of TASKS) {
    assert.ok(task.tests.length >= 3 || task.id === "greet", `${task.id}: нужно минимум 3 теста`);
    assert.ok(task.hints.length >= 2, `${task.id}: нужно минимум 2 подсказки`);
    assert.ok(task.statement.some((paragraph) => paragraph.includes(task.fnName)), `${task.id}: в условии нет имени функции`);
    const declaration = task.language === "python" ? `def ${task.fnName}(` : `function ${task.fnName}(`;
    assert.ok(task.starter.includes(declaration), `${task.id}: в заготовке нет ${declaration}`);
    assert.ok(XP_BY_DIFFICULTY[task.difficulty] > 0);
  }
});

test("Python course: 24 tasks in order of growing difficulty", () => {
  const python = TASKS.filter((task) => task.language === "python");
  assert.equal(python.length, 24);
  const difficulties = python.map((task) => task.difficulty);
  assert.deepEqual(difficulties, [...difficulties].sort((a, b) => a - b), "лёгкие задания должны идти раньше сложных");
  assert.equal(python.reduce((sum, task) => sum + XP_BY_DIFFICULTY[task.difficulty], 0), 490);
});

test("every Python task has a reference solution that passes, and a starter that does not", { skip: !hasPython && "python3 не найден" }, () => {
  for (const task of TASKS.filter((item) => item.language === "python")) {
    const code = solutions[task.id];
    assert.ok(code, `${task.id}: нет эталонного решения в test/python-solutions.json`);
    assert.ok(runPython(task, code).every(Boolean), `${task.id}: эталонное решение не проходит свои тесты`);
    assert.ok(!runPython(task, task.starter).every(Boolean), `${task.id}: заготовка проходит все тесты, значит тесты ничего не проверяют`);
  }
});

test("stages and badges work for a student who learns a single language", () => {
  assert.equal(LEVELS[0].min, 0);
  LEVELS.forEach((level, index) => index > 0 && assert.ok(level.min > LEVELS[index - 1].min, "пороги этапов должны расти"));
  assert.equal(levelInfo(0).number, 1);
  assert.equal(levelInfo(COURSE_XP).next, null, "полный курс на одном языке открывает последний этап");

  const completions = Object.fromEntries(TASKS.filter((task) => task.language === "python").map((task) => [task.id, { at: "2026-12-04T10:00:00.000Z", attempts: 1 }]));
  const progress = { ...emptyProgress(), completions, attempts: { "python-greet": 1 } };
  assert.equal(levelInfo(totalXp(progress)).next, null);
  const earned = awardBadges(progress, { hasBio: false }).earned.map((badge) => badge.id);
  assert.ok(earned.includes("all_solved"), "значок «Первый круг» доступен при прохождении только Python");
  assert.ok(earned.includes("all_easy"), "значок «Лёгкие пройдены» доступен при прохождении только Python");
});

test("three task levels: only levels with tasks are marked as available", () => {
  assert.deepEqual(TASK_LEVELS.map((level) => level.id), [1, 2, 3]);
  for (const level of TASK_LEVELS) {
    const count = TASKS.filter((task) => taskLevel(task) === level.id).length;
    assert.equal(count > 0, level.available, `уровень ${level.id}: available должен совпадать с наличием заданий`);
  }
  assert.ok(TASKS.every((task) => taskLevel(task) === 1), "пока все задания — тренажёры");
});

test("every task topic and task level has a real icon", () => {
  for (const task of TASKS) {
    const icon = topicIcon(task.topic);
    assert.ok(icon in ICON_PATHS, `${task.id}: нет иконки для темы «${task.topic}»`);
    // запасная иконка допустима только для «Алгоритмов», остальные темы должны иметь свою
    if (!task.topic.includes("Алгоритм")) assert.notEqual(icon, "flow", `${task.id}: тема «${task.topic}» не распознана`);
  }
  for (const level of TASK_LEVELS) assert.ok(level.icon in ICON_PATHS, `уровень ${level.id}: нет иконки`);
});

test("pixel cat: every mood is a 24x24 symmetric sprite with unique path colors", () => {
  for (const mood of ["awake", "happy", "sleep"] as CatMood[]) {
    const rows = catRows(mood);
    assert.equal(rows.length, 24);
    for (const row of rows) {
      assert.equal(row.length, 24);
      assert.equal(row, [...row].reverse().join(""), "кот должен быть симметричным");
    }
    const colors = buildPaths(rows).map((path) => path.color);
    assert.equal(new Set(colors).size, colors.length, "цвета path должны быть уникальны (они используются как ключи React)");
  }
});

test("statement formatting keeps the text intact and highlights code", () => {
  for (const task of TASKS) {
    for (const paragraph of task.statement) {
      assert.equal(splitStatement(paragraph).map((part) => part.text).join(""), paragraph, `${task.id}: условие искажено`);
    }
    const chips = task.statement.flatMap((paragraph) => splitStatement(paragraph).filter((part) => part.code).map((part) => part.text));
    assert.ok(chips.some((chip) => chip.startsWith(`${task.fnName}(`)), `${task.id}: вызов функции в условии не выделен`);
  }
  assert.equal(fmtValue("python", { ok: [true, null] }), '{"ok": [True, None]}');
  assert.equal(fmtValue("javascript", { ok: [true, null] }), '{"ok":[true,null]}');
  assert.equal(fmtGot("python", "false"), "False");
  assert.equal(fmtGot("python", "не json"), "не json");
});
