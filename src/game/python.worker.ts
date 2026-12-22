import { loadPyodide, version } from "pyodide";

interface PythonRequest {
  code: string;
  fnName: string;
  tests: { args: unknown[]; expected: unknown }[];
}

interface PythonResponse {
  status: "ok" | "compile_error" | "missing_function" | "error";
  message?: string;
  results: { ok: boolean; got: string; error?: string }[];
  logs: string[];
}

function isPythonResponse(value: unknown): value is PythonResponse {
  if (typeof value !== "object" || value === null || !("status" in value) || !("results" in value) || !("logs" in value)) return false;
  const response = value as Record<string, unknown>;
  return (
    ["ok", "compile_error", "missing_function", "error"].includes(String(response.status)) &&
    Array.isArray(response.results) &&
    Array.isArray(response.logs)
  );
}

const ready = loadPyodide({
  indexURL: `https://cdn.jsdelivr.net/pyodide/v${version}/full/`,
});

self.onmessage = async (event: MessageEvent<PythonRequest>) => {
  try {
    const pyodide = await ready;
    for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource"]) {
      try {
        (self as unknown as Record<string, unknown>)[name] = undefined;
      } catch {
        // Some browser globals cannot be reassigned.
      }
    }

    pyodide.globals.set("__task_code_json", JSON.stringify(event.data.code));
    pyodide.globals.set("__task_name_json", JSON.stringify(event.data.fnName));
    pyodide.globals.set("__task_cases_json", JSON.stringify(event.data.tests));
    const output: unknown = await pyodide.runPythonAsync(`
import contextlib
import json

code = json.loads(__task_code_json)
function_name = json.loads(__task_name_json)
cases = json.loads(__task_cases_json)

class LimitedOutput:
    def __init__(self):
        self.parts = []
        self.length = 0

    def write(self, text):
        allowed = min(len(text), 5000 - self.length)
        if allowed > 0:
            self.parts.append(text[:allowed])
            self.length += allowed
        return len(text)

    def flush(self):
        pass

    def getvalue(self):
        return "".join(self.parts)

output = LimitedOutput()
namespace = {}

try:
    compiled = compile(code, "<solution>", "exec")
except SyntaxError as error:
    result = {
        "status": "compile_error",
        "message": f"{error.msg} (строка {error.lineno})",
        "results": [],
        "logs": [],
    }
else:
    try:
        with contextlib.redirect_stdout(output):
            exec(compiled, namespace)
    except Exception as error:
        result = {
            "status": "error",
            "message": f"{type(error).__name__}: {error}",
            "results": [],
            "logs": output.getvalue().splitlines()[:30],
        }
    else:
        function = namespace.get(function_name)
        if not callable(function):
            result = {
                "status": "missing_function",
                "results": [],
                "logs": output.getvalue().splitlines()[:30],
            }
        else:
            results = []
            with contextlib.redirect_stdout(output):
                for case in cases:
                    try:
                        actual = function(*case["args"])
                        got = json.dumps(actual, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)
                        expected = json.dumps(case["expected"], ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)
                        results.append({"ok": got == expected, "got": got})
                    except Exception as error:
                        results.append({"ok": False, "got": "", "error": f"{type(error).__name__}: {error}"})
            result = {
                "status": "ok",
                "results": results,
                "logs": output.getvalue().splitlines()[:30],
            }

json.dumps(result, ensure_ascii=False)
`);
    if (typeof output !== "string") throw new Error("Python вернул некорректный результат проверки.");
    const response: unknown = JSON.parse(output);
    if (!isPythonResponse(response)) throw new Error("Python вернул некорректный результат проверки.");
    self.postMessage(response);
  } catch (error) {
    self.postMessage({
      status: "error",
      message: error instanceof Error ? error.message : "Не удалось загрузить Python.",
      results: [],
      logs: [],
    } satisfies PythonResponse);
  }
};

ready.then(
  () => self.postMessage({ type: "ready" }),
  (error: unknown) =>
    self.postMessage({
      type: "startup_error",
      message: error instanceof Error ? error.message : "Не удалось загрузить Python.",
    }),
);
