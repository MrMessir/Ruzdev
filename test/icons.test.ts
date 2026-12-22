import assert from "node:assert/strict";
import { test } from "node:test";
import { ICON_ALIASES, ICON_PATHS, iconPaths, type IconName } from "../src/components/iconPaths";

// Иконки из дизайн-системы (пак): все они должны существовать.
const REQUIRED: IconName[] = [
  "home", "code", "trophy", "briefcase", "user", "chart", "calendar", "bell", "search", "gear",
  "play", "pause", "stop", "checkCircle", "close", "info", "alert", "star", "heart", "bookmark",
  "file", "copy", "folder", "cloudUp", "cloudDown", "link", "external", "trash", "pencil", "eye",
  "lock", "unlock", "shield", "bolt", "gift", "crown", "medal", "target", "layers", "grid",
  "chat", "help", "terminal", "database", "cloud", "chip", "databasePlus", "filter", "sort", "swap",
  "translate", "sun", "moon", "monitor", "phone", "tablet", "arrowLeft", "arrowRight", "refresh",
  // темы и уровни заданий
  "hash", "branch", "quote", "list", "repeat", "braces", "flow", "bug", "rocket", "flag",
];

test("icon pack contains every icon from the design system", () => {
  for (const name of REQUIRED) assert.ok(iconPaths(name).length > 0, `нет иконки ${name}`);
});

test("icon paths are well-formed SVG path data", () => {
  const allowed = /^[MmLlHhVvCcSsQqTtAaZz0-9eE+\-.,\s]+$/;
  for (const [name, paths] of Object.entries(ICON_PATHS)) {
    assert.ok(paths.length > 0, `${name}: пустая иконка`);
    for (const d of paths) {
      assert.match(d, allowed, `${name}: недопустимые символы в пути`);
      assert.match(d, /^[Mm]/, `${name}: путь должен начинаться с M`);
      assert.ok(!/NaN|undefined/.test(d), `${name}: в пути NaN или undefined`);
    }
  }
});

test("old icon names still work through aliases", () => {
  for (const [alias, target] of Object.entries(ICON_ALIASES)) {
    assert.deepEqual(iconPaths(alias as IconName), ICON_PATHS[target], `${alias} должен указывать на ${target}`);
  }
});
