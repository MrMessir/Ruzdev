import type { AuthField } from "../types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly field?: AuthField,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAuthField(value: unknown): value is AuthField {
  return value === "nickname" || value === "email" || value === "password" || value === "form";
}

export async function apiRequest<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    credentials: "same-origin",
    headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    if (response.ok) throw new Error("Сервер вернул некорректный ответ.", { cause: error });
    throw new ApiError(`Ошибка запроса (${response.status}).`, response.status);
  }

  if (!response.ok) {
    const body = isRecord(payload) && isRecord(payload.error) ? payload.error : null;
    const message = body && typeof body.message === "string" ? body.message : `Ошибка запроса (${response.status}).`;
    const field = body && isAuthField(body.field) ? body.field : undefined;
    throw new ApiError(
      message,
      response.status,
      field,
    );
  }

  return payload as T;
}
