/**
 * Генерирует docs/icons.html — лист со всеми линейными иконками RUZDEV.
 * Запуск: npm run icons, затем откройте docs/icons.html в браузере.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ICON_ALIASES, ICON_PATHS } from "../src/components/iconPaths";

const FILLED = new Set(["play", "pause", "stop", "crown"]);
const ACCENT = new Set(["home", "play", "checkCircle", "folder", "shield", "bolt", "gift", "crown", "medal", "target", "sun", "star"]);

const tiles = Object.entries(ICON_PATHS)
  .map(([name, paths]) => {
    const color = ACCENT.has(name) ? "#a3e635" : "#c9cdd1";
    const fill = FILLED.has(name) ? color : "none";
    const body = paths.map((d) => `<path d="${d}"/>`).join("");
    return `<figure class="t${name === "home" ? " on" : ""}"><svg viewBox="0 0 24 24" width="30" height="30" fill="${fill}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg><figcaption>${name}</figcaption></figure>`;
  })
  .join("");

const aliases = Object.entries(ICON_ALIASES).map(([from, to]) => `${from} → ${to}`).join(", ");
const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><title>Иконки RUZDEV</title>
<style>body{margin:0;background:#050607;font:12px system-ui,sans-serif;color:#8b948e}h1{font:700 22px system-ui;color:#eef0ec;margin:24px 24px 4px}p{margin:0 24px 8px}
.g{display:grid;grid-template-columns:repeat(auto-fill,92px);gap:14px;padding:24px}
.t{margin:0;width:92px;height:92px;border-radius:22px;background:linear-gradient(160deg,#141716,#0b0d0c);border:1px solid #1f2422;box-shadow:inset 0 1px 0 rgba(255,255,255,.05);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
.on{border-color:#a3e635;background:linear-gradient(160deg,#1c2a0d,#0f1608)}figcaption{font-size:10px}</style>
<h1>Иконки RUZDEV</h1><p>${Object.keys(ICON_PATHS).length} иконок. Использование: &lt;Icon name="home" size={22} /&gt;. Старые имена: ${aliases}.</p>
<div class="g">${tiles}</div></html>`;

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../docs/icons.html");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`Готово: ${out}`);
