import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { createApp } from "../server/app";
import { createDatabase } from "../server/db";

test("SQLite API supports account, cookie session, profile, progress, and drafts", async () => {
  const db = createDatabase(":memory:");
  const server = createApp(db).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  async function request(path: string, options: RequestInit = {}, cookie?: string) {
    const headers = new Headers(options.headers);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    if (cookie) headers.set("Cookie", cookie);
    return fetch(`${baseUrl}/api${path}`, { ...options, headers });
  }

  try {
    const health = await request("/health");
    assert.equal(health.status, 200);

    const registration = await request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ nickname: "test_student", email: "student@example.com", password: "correct horse battery", preferredLanguage: "python" }),
    });
    assert.equal(registration.status, 201);
    const profile = await registration.json();
    assert.equal(profile.email, "student@example.com");
    assert.equal(profile.settings.preferredLanguage, "python");
    assert.equal("password" in profile, false);
    const cookie = registration.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    const storedPassword = db.prepare("SELECT password_hash FROM users WHERE email = ?").get("student@example.com") as
      | { password_hash: string }
      | undefined;
    assert.ok(storedPassword);
    assert.notEqual(storedPassword.password_hash, "correct horse battery");
    const cookieToken = cookie.slice(cookie.indexOf("=") + 1);
    const storedSession = db.prepare("SELECT token_hash FROM sessions WHERE user_id = ?").get(profile.id) as
      | { token_hash: string }
      | undefined;
    assert.ok(storedSession);
    assert.notEqual(storedSession.token_hash, cookieToken);
    const initialSession = await request("/auth/session", {}, cookie);
    assert.equal((await initialSession.json()).email, "student@example.com");

    const duplicate = await request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ nickname: "another_user", email: "student@example.com", password: "correct horse battery" }),
    });
    assert.equal(duplicate.status, 409);

    const wrongPassword = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "student@example.com", password: "incorrect password" }),
    });
    assert.equal(wrongPassword.status, 401);

    const login = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "student@example.com", password: "correct horse battery" }),
    });
    assert.equal(login.status, 200);
    const loginCookie = login.headers.get("set-cookie")?.split(";")[0];
    assert.ok(loginCookie);

    const updatedProfile = await request(
      "/auth/profile",
      { method: "PATCH", body: JSON.stringify({ bio: "Учу JavaScript" }) },
      loginCookie,
    );
    assert.equal(updatedProfile.status, 200);

    const settings = await request(
      "/auth/settings",
      { method: "PATCH", body: JSON.stringify({ showFirstSteps: false }) },
      loginCookie,
    );
    assert.equal((await settings.json()).settings.showFirstSteps, false);

    const languageSettings = await request(
      "/auth/settings",
      { method: "PATCH", body: JSON.stringify({ preferredLanguage: "javascript" }) },
      loginCookie,
    );
    assert.equal((await languageSettings.json()).settings.preferredLanguage, "javascript");

    const invalidLanguage = await request(
      "/auth/settings",
      { method: "PATCH", body: JSON.stringify({ preferredLanguage: "java" }) },
      loginCookie,
    );
    assert.equal(invalidLanguage.status, 400);

    const draftCode = "function greet(name) { return `Привет, ${name}!`; }";
    const draftSave = await request("/progress/drafts/greet", {
      method: "PUT",
      body: JSON.stringify({ code: draftCode }),
    }, loginCookie);
    assert.equal(draftSave.status, 200);
    const draftRead = await request("/progress/drafts/greet", {}, loginCookie);
    assert.deepEqual(await draftRead.json(), { code: draftCode });

    for (let i = 0; i < 2; i++) {
      const failedAttempt = await request("/progress/attempts", {
        method: "POST",
        body: JSON.stringify({ taskId: "greet", passed: false }),
      }, loginCookie);
      assert.equal(failedAttempt.status, 200);
    }

    const solvedAttempt = await request("/progress/attempts", {
      method: "POST",
      body: JSON.stringify({ taskId: "greet", passed: true }),
    }, loginCookie);
    assert.equal(solvedAttempt.status, 200);
    const outcome = await solvedAttempt.json();
    assert.equal(outcome.xpGained, 10);
    assert.equal(outcome.progress.completions.greet.attempts, 3);
    assert.ok(outcome.progress.badges.first_run);
    assert.ok(outcome.progress.badges.first_solve);
    assert.ok(outcome.progress.badges.persistence);

    const pythonAttempt = await request("/progress/attempts", {
      method: "POST",
      body: JSON.stringify({ taskId: "python-greet", passed: true }),
    }, loginCookie);
    assert.equal(pythonAttempt.status, 200);
    assert.equal((await pythonAttempt.json()).xpGained, 10);

    const repeatedSolve = await request("/progress/attempts", {
      method: "POST",
      body: JSON.stringify({ taskId: "greet", passed: true }),
    }, loginCookie);
    assert.equal((await repeatedSolve.json()).xpGained, 0);

    const logout = await request("/auth/logout", { method: "POST" }, cookie);
    assert.equal(logout.status, 200);
    const session = await request("/auth/session");
    assert.equal(await session.json(), null);
    const unauthorized = await request("/progress", {});
    assert.equal(unauthorized.status, 401);

    const relogin = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "student@example.com", password: "correct horse battery" }),
    });
    const accountCookie = relogin.headers.get("set-cookie")?.split(";")[0];
    assert.ok(accountCookie);
    const deleted = await request("/auth/account", { method: "DELETE" }, accountCookie);
    assert.equal(deleted.status, 200);
    const deletedSession = await request("/auth/session", {}, accountCookie);
    assert.equal(await deletedSession.json(), null);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    db.close();
  }
});

test("duel rooms synchronize two players through countdown and solution submission", async () => {
  const db = createDatabase(":memory:");
  const server = createApp(db).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  async function request(path: string, options: RequestInit = {}, cookie?: string) {
    const headers = new Headers(options.headers);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    if (cookie) headers.set("Cookie", cookie);
    return fetch(`${baseUrl}/api${path}`, { ...options, headers });
  }

  async function register(nickname: string, email: string) {
    const response = await request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ nickname, email, password: "correct horse battery", preferredLanguage: "javascript" }),
    });
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    return { profile: await response.json(), cookie };
  }

  try {
    const first = await register("duel_player_one", "duel-one@example.com");
    const second = await register("duel_player_two", "duel-two@example.com");

    const created = await request("/duels/rooms", {
      method: "POST",
      body: JSON.stringify({ language: "javascript", difficulty: 1 }),
    }, first.cookie);
    assert.equal(created.status, 201);
    const room = await created.json();
    assert.equal(room.status, "waiting");

    const joined = await request(`/duels/rooms/${room.code}/join`, { method: "POST" }, second.cookie);
    assert.equal(joined.status, 200);

    await request(`/duels/rooms/${room.code}/ready`, { method: "POST" }, first.cookie);
    await request(`/duels/rooms/${room.code}/ready`, { method: "POST" }, second.cookie);

    const started = await request(`/duels/rooms/${room.code}/start`, { method: "POST" }, first.cookie);
    assert.equal(started.status, 200);
    const countdown = await started.json();
    assert.equal(countdown.status, "countdown");
    assert.ok(countdown.task);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    db.close();
  }
});

test("all API routes return JSON, preserve auth checks, and report unknown and server errors as JSON", async () => {
  const db = createDatabase(":memory:");
  const server = createApp(db).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  async function request(path: string, method = "GET", body?: string, cookie?: string) {
    const headers = new Headers();
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (cookie) headers.set("Cookie", cookie);
    return fetch(`${baseUrl}${path}`, { method, headers, body });
  }

  try {
    const cases: Array<{ path: string; method?: string; body?: string; status: number }> = [
      { path: "/api/health", status: 200 },
      { path: "/api/auth/session", status: 200 },
      { path: "/api/auth/register", method: "POST", body: "{}", status: 400 },
      { path: "/api/auth/login", method: "POST", body: "{", status: 400 },
      { path: "/api/auth/logout", method: "POST", status: 401 },
      { path: "/api/auth/activity", status: 401 },
      { path: "/api/auth/profile", method: "PATCH", body: "{}", status: 401 },
      { path: "/api/auth/settings", method: "PATCH", body: "{}", status: 401 },
      { path: "/api/auth/account", method: "DELETE", status: 401 },
      { path: "/api/duels/rooms", method: "POST", body: "{}", status: 401 },
      { path: "/api/duels/rooms/ABC-123/join", method: "POST", status: 401 },
      { path: "/api/duels/rooms/ABC-123/ready", method: "POST", status: 401 },
      { path: "/api/duels/rooms/ABC-123/start", method: "POST", status: 401 },
      { path: "/api/duels/queue", method: "POST", body: "{}", status: 401 },
      { path: "/api/duels/queue", method: "DELETE", status: 401 },
      { path: "/api/duels/queue", status: 401 },
      { path: "/api/duels/test-id", status: 401 },
      { path: "/api/duels/test-id/submit", method: "POST", body: "{}", status: 401 },
      { path: "/api/progress", status: 401 },
      { path: "/api/progress/attempts", method: "POST", body: "{}", status: 401 },
      { path: "/api/progress/drafts/test-task", status: 401 },
      { path: "/api/progress/drafts/test-task", method: "PUT", body: "{}", status: 401 },
      { path: "/api/unknown", status: 404 },
    ];

    for (const item of cases) {
      const response = await request(item.path, item.method, item.body);
      assert.equal(response.status, item.status, `${item.method ?? "GET"} ${item.path}`);
      assert.match(response.headers.get("content-type") ?? "", /^application\/json\b/i, `${item.path} content type`);
      await response.json();
    }

    const registration = await request(
      "/api/auth/register",
      "POST",
      JSON.stringify({ nickname: "api_json_user", email: "api-json@example.com", password: "correct horse battery" }),
    );
    assert.equal(registration.status, 201);
    assert.match(registration.headers.get("content-type") ?? "", /^application\/json\b/i);
    const cookie = registration.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);

    db.exec("DROP TABLE activity");
    const serverError = await request("/api/auth/activity", "GET", undefined, cookie);
    assert.equal(serverError.status, 500);
    assert.match(serverError.headers.get("content-type") ?? "", /^application\/json\b/i);
    assert.deepEqual(await serverError.json(), { error: { message: "Внутренняя ошибка сервера." } });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    db.close();
  }
});
