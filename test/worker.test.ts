import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker/index";

const assetResponse = new Response("<!doctype html><title>app</title>", {
  headers: { "Content-Type": "text/html" },
});

test("Worker forwards API requests to the configured HTTPS origin and preserves JSON and cookies", async () => {
  const originalFetch = globalThis.fetch;
  let forwardedUrl = "";
  let forwardedMethod = "";
  let forwardedCookie = "";
  let forwardedBody = "";

  globalThis.fetch = async (input) => {
    assert.ok(input instanceof Request);
    forwardedUrl = input.url;
    forwardedMethod = input.method;
    forwardedCookie = input.headers.get("cookie") ?? "";
    forwardedBody = await input.text();
    return new Response(JSON.stringify({ ok: true }), {
      status: 201,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": "ruzdev_session=token; HttpOnly; Secure; SameSite=Lax",
      },
    });
  };

  try {
    const response = await worker.fetch(
      new Request("https://ruzdev.example.workers.dev/api/auth/login?next=%2Fapp", {
        method: "POST",
        headers: { Cookie: "ruzdev_session=existing", "Content-Type": "application/json" },
        body: JSON.stringify({ email: "student@example.com" }),
      }),
      { API_ORIGIN: "https://api.example.com", ASSETS: { fetch: async () => assetResponse } },
    );

    assert.equal(response.status, 201);
    assert.equal(response.headers.get("content-type"), "application/json");
    assert.match(response.headers.get("set-cookie") ?? "", /ruzdev_session=token/);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(forwardedUrl, "https://api.example.com/api/auth/login?next=%2Fapp");
    assert.equal(forwardedMethod, "POST");
    assert.equal(forwardedCookie, "ruzdev_session=existing");
    assert.deepEqual(JSON.parse(forwardedBody), { email: "student@example.com" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Worker returns a JSON 503 when API_ORIGIN is not configured", async () => {
  const response = await worker.fetch(
    new Request("https://ruzdev.example.workers.dev/api/auth/session"),
    { ASSETS: { fetch: async () => assetResponse } },
  );

  assert.equal(response.status, 503);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json/);
  assert.deepEqual(await response.json(), {
    error: { message: "API не настроен: не задан API_ORIGIN." },
  });
});

test("Worker converts an HTML fallback from the API origin into a JSON 502", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => assetResponse;

  try {
    const response = await worker.fetch(
      new Request("https://ruzdev.example.workers.dev/api/auth/session"),
      { API_ORIGIN: "https://api.example.com", ASSETS: { fetch: async () => assetResponse } },
    );

    assert.equal(response.status, 502);
    assert.match(response.headers.get("content-type") ?? "", /^application\/json/);
    assert.deepEqual(await response.json(), {
      error: { message: "API вернул ответ неожиданного формата." },
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Worker converts malformed JSON from the API origin into a JSON 502", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{", {
    headers: { "Content-Type": "application/json" },
  });

  try {
    const response = await worker.fetch(
      new Request("https://ruzdev.example.workers.dev/api/auth/session"),
      { API_ORIGIN: "https://api.example.com", ASSETS: { fetch: async () => assetResponse } },
    );

    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), {
      error: { message: "API вернул некорректный JSON." },
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Worker preserves bodyless JSON HEAD responses", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, {
    headers: { "Content-Type": "application/json" },
  });

  try {
    const response = await worker.fetch(
      new Request("https://ruzdev.example.workers.dev/api/health", { method: "HEAD" }),
      { API_ORIGIN: "https://api.example.com", ASSETS: { fetch: async () => assetResponse } },
    );

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "application/json");
    assert.equal(await response.text(), "");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Worker sends non-API paths to static assets for SPA fallback", async () => {
  let requestedAsset = "";
  const response = await worker.fetch(
    new Request("https://ruzdev.example.workers.dev/practice"),
    {
      ASSETS: {
        fetch: async (request) => {
          requestedAsset = new URL(request.url).pathname;
          return assetResponse;
        },
      },
    },
  );

  assert.equal(response, assetResponse);
  assert.equal(requestedAsset, "/practice");
});
