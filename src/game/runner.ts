import type { Task } from "./tasks";

export interface TestResult {
  ok: boolean;
  got: string;
  error?: string;
}

export interface RunResult {
  status: "ok" | "compile_error" | "missing_function" | "timeout" | "error";
  message?: string;
  results: TestResult[];
  logs: string[];
}

function runPythonTask(task: Task, code: string, timeoutMs: number): Promise<RunResult> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./python.worker.ts", import.meta.url), { type: "module" });
    } catch {
      resolve({ status: "error", message: "Браузер не смог запустить Python.", results: [], logs: [] });
      return;
    }

    let timer: ReturnType<typeof setTimeout>;
    const finish = (result: RunResult) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    timer = setTimeout(
      () => finish({ status: "timeout", message: "Код выполняется слишком долго. Возможно, в нём бесконечный цикл.", results: [], logs: [] }),
      120_000,
    );

    worker.onmessage = (event: MessageEvent<RunResult | { type: "ready" | "startup_error"; message?: string }>) => {
      const message = event.data;
      if ("type" in message) {
        if (message.type === "ready") {
          clearTimeout(timer);
          timer = setTimeout(
            () => finish({ status: "timeout", message: "Код выполняется слишком долго. Возможно, в нём бесконечный цикл.", results: [], logs: [] }),
            timeoutMs,
          );
          worker.postMessage({ code, fnName: task.fnName, tests: task.tests });
        } else {
          finish({ status: "error", message: message.message ?? "Не удалось загрузить Python.", results: [], logs: [] });
        }
        return;
      }
      finish(message);
    };
    worker.onerror = (event: ErrorEvent) =>
      finish({ status: "error", message: event.message || "Ошибка при выполнении кода.", results: [], logs: [] });
  });
}

/**
 * Код ученика выполняется в отдельном Web Worker с таймаутом: бесконечный цикл
 * не повесит страницу, а доступ к DOM и интерфейсу у кода закрыт.
 * Сетевые API в воркере отключаются, но это защита уровня демо; для боевой версии
 * нужна полноценная песочница (iframe sandbox / сервер с изоляцией).
 */
const WORKER_SOURCE = String.raw`
var logs = [];
function show(v) { try { var s = JSON.stringify(v); return s === undefined ? "undefined" : s; } catch (e) { return String(v); } }
console.log = function () { if (logs.length < 30) logs.push(Array.prototype.map.call(arguments, function (a) { return typeof a === "string" ? a : show(a); }).join(" ")); };
["fetch","XMLHttpRequest","WebSocket","EventSource","importScripts","Worker","SharedWorker","indexedDB","caches"].forEach(function (k) { try { self[k] = undefined; } catch (e) {} });
self.onmessage = function (e) {
  var d = e.data, fn;
  try {
    fn = new Function(d.code + "\n;return (typeof " + d.fnName + " === 'function') ? " + d.fnName + " : undefined;")();
  } catch (err) {
    self.postMessage({ status: "compile_error", message: String((err && err.message) || err), results: [], logs: logs });
    return;
  }
  if (!fn) { self.postMessage({ status: "missing_function", results: [], logs: logs }); return; }
  var results = d.tests.map(function (t) {
    try { var out = fn.apply(null, t.args); return { ok: show(out) === show(t.expected), got: show(out) }; }
    catch (err) { return { ok: false, got: "", error: String((err && err.message) || err) }; }
  });
  self.postMessage({ status: "ok", results: results, logs: logs });
};
`;

export function runTask(task: Task, code: string, timeoutMs = 2000): Promise<RunResult> {
  if (task.language === "python") return runPythonTask(task, code, timeoutMs);

  return new Promise((resolve) => {
    let url = "";
    let worker: Worker;
    try {
      url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
      worker = new Worker(url);
    } catch {
      resolve({ status: "error", message: "Браузер не смог запустить проверку кода.", results: [], logs: [] });
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: RunResult) => {
      if (timer) clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(result);
    };
    timer = setTimeout(
      () => finish({ status: "timeout", message: "Код выполняется слишком долго. Возможно, в нём бесконечный цикл.", results: [], logs: [] }),
      timeoutMs,
    );
    worker.onmessage = (e: MessageEvent<RunResult>) => finish(e.data);
    worker.onerror = (e: ErrorEvent) => finish({ status: "error", message: e.message || "Ошибка при выполнении кода.", results: [], logs: [] });
    worker.postMessage({ code, fnName: task.fnName, tests: task.tests });
  });
}
