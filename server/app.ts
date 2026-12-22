import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import cookieParser from "cookie-parser";
import express, { type ErrorRequestHandler, type Request, type RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { awardBadges, emptyProgress, levelInfo, totalXp, type Progress } from "../src/game/rules";
import { TASKS, XP_BY_DIFFICULTY, getTask } from "../src/game/tasks";
import { isProgrammingLanguage, type ProgrammingLanguage } from "../src/game/languages";
import { validateBio, validateEmail, validateNewPassword, validateNickname } from "../src/lib/validation";
import type { ActivityItem, ActivityKind, AuthField, Profile } from "../src/types";
import type { AppDatabase } from "./db";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

const SESSION_COOKIE = "ruzdev_session";
const SESSION_DAYS = 14;
const MAX_DRAFT_LENGTH = 20_000;

interface UserRow {
  id: string;
  nickname: string;
  email: string;
  bio: string;
  created_at: string;
  show_first_steps: number;
  preferred_language: ProgrammingLanguage;
  password_hash?: string;
}

interface ActivityRow {
  id: string;
  kind: ActivityKind;
  at: string;
}

interface CompletionRow {
  task_id: string;
  completed_at: string;
  attempts: number;
}

interface CountRow {
  task_id: string;
  attempt_count: number;
}

interface BadgeRow {
  badge_id: string;
  awarded_at: string;
}

class ApiError extends Error {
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

function profileFromRow(row: UserRow): Profile {
  return {
    id: row.id,
    nickname: row.nickname,
    email: row.email,
    bio: row.bio,
    createdAt: row.created_at,
    settings: { showFirstSteps: Boolean(row.show_first_steps), preferredLanguage: row.preferred_language },
  };
}

function getUser(db: AppDatabase, userId: string): UserRow {
  const row = db.prepare("SELECT id, nickname, email, bio, created_at, show_first_steps, preferred_language FROM users WHERE id = ?").get(userId) as UserRow | undefined;
  if (!row) throw new ApiError("Профиль не найден. Войдите заново.", 401);
  return row;
}

function getUserId(req: Request): string {
  if (!req.userId) throw new ApiError("Войдите в аккаунт.", 401);
  return req.userId;
}

function getTaskId(req: Request): string {
  const taskId = req.params.taskId;
  if (typeof taskId !== "string") throw new ApiError("Задание не найдено.", 404);
  return taskId;
}

function recordActivity(db: AppDatabase, userId: string, kind: ActivityKind): void {
  db.prepare("INSERT INTO activity (id, user_id, kind, at) VALUES (?, ?, ?, ?)").run(
    randomBytes(8).toString("hex"),
    userId,
    kind,
    new Date().toISOString(),
  );
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function setSession(db: AppDatabase, res: express.Response, userId: string): void {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(hashToken(token), userId, expiresAt);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
}

function resolveSession(db: AppDatabase): RequestHandler {
  return (req, res, next) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof token !== "string") {
      next();
      return;
    }

    const row = db.prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?").get(hashToken(token)) as
      | { user_id: string; expires_at: string }
      | undefined;
    if (!row || row.expires_at <= new Date().toISOString()) {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
      res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
      next();
      return;
    }

    req.userId = row.user_id;
    next();
  };
}

function requireAuth(req: Request, _res: express.Response, next: express.NextFunction): void {
  if (!req.userId) {
    next(new ApiError("Войдите в аккаунт.", 401));
    return;
  }
  next();
}

function derivePassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derivePassword(password, salt);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, keyHex] = stored.split(":");
  if (!saltHex || !keyHex || !/^[a-f0-9]{32}$/.test(saltHex) || !/^[a-f0-9]{128}$/.test(keyHex)) return false;
  const expected = Buffer.from(keyHex, "hex");
  const actual = await derivePassword(password, Buffer.from(saltHex, "hex"));
  return timingSafeEqual(actual, expected);
}

function loadProgress(db: AppDatabase, userId: string): Progress {
  const progress = emptyProgress();
  const completions = db.prepare("SELECT task_id, completed_at, attempts FROM completions WHERE user_id = ?").all(userId) as CompletionRow[];
  for (const completion of completions) {
    progress.completions[completion.task_id] = { at: completion.completed_at, attempts: completion.attempts };
  }

  const counts = db.prepare("SELECT task_id, COUNT(*) AS attempt_count FROM attempts WHERE user_id = ? GROUP BY task_id").all(userId) as CountRow[];
  for (const item of counts) progress.attempts[item.task_id] = item.attempt_count;

  const days = db.prepare("SELECT DISTINCT substr(created_at, 1, 10) AS day FROM attempts WHERE user_id = ? ORDER BY day DESC LIMIT 400").all(userId) as { day: string }[];
  progress.activeDays = days.map((item) => item.day).reverse();

  const badges = db.prepare("SELECT badge_id, awarded_at FROM badges WHERE user_id = ?").all(userId) as BadgeRow[];
  for (const badge of badges) progress.badges[badge.badge_id] = badge.awarded_at;
  return progress;
}

function storeNewBadges(db: AppDatabase, userId: string, progress: Progress): void {
  const insert = db.prepare("INSERT OR IGNORE INTO badges (user_id, badge_id, awarded_at) VALUES (?, ?, ?)");
  for (const [badgeId, awardedAt] of Object.entries(progress.badges)) insert.run(userId, badgeId, awardedAt);
}

function newProgress(db: AppDatabase, userId: string, hasBio: boolean) {
  const progress = loadProgress(db, userId);
  const { progress: updated, earned } = awardBadges(progress, { hasBio });
  storeNewBadges(db, userId, updated);
  return { progress: updated, newBadges: earned };
}

function createId(): string {
  return `RUZ-${randomBytes(5).toString("hex").toUpperCase()}`;
}

export function createApp(db: AppDatabase) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "32kb" }));
  app.use(cookieParser());
  app.use(resolveSession(db));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ error: { message: "Слишком много попыток. Попробуйте позже." } }),
  });

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  app.get("/api/auth/session", (req, res) => {
    if (!req.userId) return res.json(null);
    return res.json(profileFromRow(getUser(db, req.userId)));
  });

  app.post("/api/auth/register", authLimiter, async (req, res) => {
    const body: unknown = req.body;
    if (!isRecord(body) || typeof body.nickname !== "string" || typeof body.email !== "string" || typeof body.password !== "string") {
      throw new ApiError("Заполните все поля.", 400, "form");
    }

    const nickname = body.nickname.trim();
    const email = body.email.trim().toLowerCase();
    const nicknameError = validateNickname(nickname);
    if (nicknameError) throw new ApiError(nicknameError, 400, "nickname");
    const emailError = validateEmail(email);
    if (emailError) throw new ApiError(emailError, 400, "email");
    const passwordError = validateNewPassword(body.password);
    if (passwordError) throw new ApiError(passwordError, 400, "password");
    if (Buffer.byteLength(body.password, "utf8") > 256) throw new ApiError("Пароль слишком длинный.", 400, "password");
    const preferredLanguage = body.preferredLanguage === undefined ? "javascript" : body.preferredLanguage;
    if (!isProgrammingLanguage(preferredLanguage)) throw new ApiError("Выберите доступный язык.", 400);

    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
      throw new ApiError("Профиль с таким email уже существует.", 409, "email");
    }
    if (db.prepare("SELECT 1 FROM users WHERE nickname = ? COLLATE NOCASE").get(nickname)) {
      throw new ApiError("Этот никнейм уже занят. Выберите другой.", 409, "nickname");
    }

    const id = createId();
    const createdAt = new Date().toISOString();
    const passwordHash = await hashPassword(body.password);
    try {
      db.transaction(() => {
        db.prepare("INSERT INTO users (id, nickname, email, password_hash, bio, created_at, preferred_language) VALUES (?, ?, ?, ?, '', ?, ?)").run(
          id,
          nickname,
          email,
          passwordHash,
          createdAt,
          preferredLanguage,
        );
        recordActivity(db, id, "profile_created");
      })();
    } catch (error) {
      if (error instanceof Error && error.message.includes("users.email")) {
        throw new ApiError("Профиль с таким email уже существует.", 409, "email");
      }
      if (error instanceof Error && error.message.includes("users.nickname")) {
        throw new ApiError("Этот никнейм уже занят. Выберите другой.", 409, "nickname");
      }
      throw error;
    }

    setSession(db, res, id);
    return res.status(201).json(profileFromRow(getUser(db, id)));
  });

  app.post("/api/auth/login", authLimiter, async (req, res) => {
    const body: unknown = req.body;
    if (!isRecord(body) || typeof body.email !== "string" || typeof body.password !== "string") {
      throw new ApiError("Введите email и пароль.", 400, "form");
    }
    if (Buffer.byteLength(body.password, "utf8") > 256) throw new ApiError("Email или пароль указаны неверно.", 401, "form");

    const email = body.email.trim().toLowerCase();
    const row = db.prepare("SELECT id, nickname, email, bio, created_at, show_first_steps, preferred_language, password_hash FROM users WHERE email = ?").get(email) as
      | UserRow
      | undefined;
    const fakeHash = `${"00".repeat(16)}:${"00".repeat(64)}`;
    const passwordValid = await verifyPassword(body.password, row?.password_hash ?? fakeHash);
    if (!row || !passwordValid) throw new ApiError("Email или пароль указаны неверно.", 401, "form");

    recordActivity(db, row.id, "signed_in");
    setSession(db, res, row.id);
    return res.json(profileFromRow(row));
  });

  app.post("/api/auth/logout", requireAuth, (req, res) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof token === "string") db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
    return res.json({ ok: true });
  });

  app.get("/api/auth/activity", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const rows = db.prepare("SELECT id, kind, at FROM activity WHERE user_id = ? ORDER BY at DESC LIMIT 10").all(userId) as ActivityRow[];
    return res.json(rows as ActivityItem[]);
  });

  app.patch("/api/auth/profile", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const body: unknown = req.body;
    if (!isRecord(body)) throw new ApiError("Некорректные данные профиля.", 400);
    const current = getUser(db, userId);
    let nickname = current.nickname;
    let bio = current.bio;

    if (body.nickname !== undefined) {
      if (typeof body.nickname !== "string") throw new ApiError("Некорректный никнейм.", 400, "nickname");
      nickname = body.nickname.trim();
      const error = validateNickname(nickname);
      if (error) throw new ApiError(error, 400, "nickname");
      if (db.prepare("SELECT 1 FROM users WHERE nickname = ? COLLATE NOCASE AND id != ?").get(nickname, userId)) {
        throw new ApiError("Этот никнейм уже занят.", 409, "nickname");
      }
    }
    if (body.bio !== undefined) {
      if (typeof body.bio !== "string") throw new ApiError("Некорректное описание профиля.", 400);
      bio = body.bio.trim();
      const error = validateBio(bio);
      if (error) throw new ApiError(error, 400);
    }

    if (nickname !== current.nickname || bio !== current.bio) {
      db.transaction(() => {
        db.prepare("UPDATE users SET nickname = ?, bio = ? WHERE id = ?").run(nickname, bio, userId);
        recordActivity(db, userId, "profile_updated");
      })();
    }
    return res.json(profileFromRow(getUser(db, userId)));
  });

  app.patch("/api/auth/settings", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const body: unknown = req.body;
    if (
      !isRecord(body) ||
      (body.showFirstSteps === undefined && body.preferredLanguage === undefined) ||
      (body.showFirstSteps !== undefined && typeof body.showFirstSteps !== "boolean") ||
      (body.preferredLanguage !== undefined && !isProgrammingLanguage(body.preferredLanguage))
    ) {
      throw new ApiError("Некорректные настройки профиля.", 400);
    }

    const current = getUser(db, userId);
    const showFirstSteps = typeof body.showFirstSteps === "boolean" ? body.showFirstSteps : Boolean(current.show_first_steps);
    const preferredLanguage = isProgrammingLanguage(body.preferredLanguage) ? body.preferredLanguage : current.preferred_language;
    if (Boolean(current.show_first_steps) !== showFirstSteps || current.preferred_language !== preferredLanguage) {
      db.transaction(() => {
        db.prepare("UPDATE users SET show_first_steps = ?, preferred_language = ? WHERE id = ?").run(showFirstSteps ? 1 : 0, preferredLanguage, userId);
        recordActivity(db, userId, "settings_updated");
      })();
    }
    return res.json(profileFromRow(getUser(db, userId)));
  });

  app.delete("/api/auth/account", requireAuth, (req, res) => {
    db.prepare("DELETE FROM users WHERE id = ?").run(getUserId(req));
    res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
    return res.json({ ok: true });
  });

  const duelCode = () => randomBytes(3).toString("hex").toUpperCase().replace(/(.{3})(.{3})/, "$1-$2");

  interface DuelRow {
    id: string;
    code: string;
    language: ProgrammingLanguage;
    difficulty: number;
    task_id: string | null;
    status: "waiting" | "countdown" | "coding" | "finished";
    creator_id: string;
    winner_id: string | null;
    started_at: string | null;
    study_ends_at: string | null;
    solve_ends_at: string | null;
    finished_at: string | null;
  }

  interface DuelPlayerRow {
    duel_id: string;
    user_id: string;
    ready: number;
    passed: number;
    solved_at: string | null;
  }

  function randomDuelTask(language: ProgrammingLanguage, difficulty: number) {
    const options = TASKS.filter((task) => task.language === language && task.difficulty === difficulty);
    const pool = options.length > 0 ? options : TASKS.filter((task) => task.language === language);
    return pool[Math.floor(Math.random() * pool.length)] ?? TASKS[0];
  }

  function refreshDuelStatus(duelId: string): DuelRow {
    const duel = db.prepare("SELECT * FROM duels WHERE id = ?").get(duelId) as DuelRow | undefined;
    if (!duel) throw new ApiError("Дуэль не найдена.", 404);
    const now = Date.now();
    if (duel.status === "countdown" && duel.study_ends_at && Date.parse(duel.study_ends_at) <= now) {
      db.prepare("UPDATE duels SET status = 'coding' WHERE id = ?").run(duelId);
      duel.status = "coding";
    }
    if (duel.status === "coding" && duel.solve_ends_at && Date.parse(duel.solve_ends_at) <= now) {
      const winner = db.prepare(
        "SELECT user_id FROM duel_players WHERE duel_id = ? AND passed = 1 ORDER BY solved_at ASC LIMIT 1",
      ).get(duelId) as { user_id: string } | undefined;
      db.prepare(
        "UPDATE duels SET status = 'finished', winner_id = ?, finished_at = ? WHERE id = ?",
      ).run(winner?.user_id ?? null, new Date().toISOString(), duelId);
      duel.status = "finished";
      duel.winner_id = winner?.user_id ?? null;
    }
    return duel;
  }

  function createMatchedDuel(userId: string, opponentId: string, language: ProgrammingLanguage, difficulty: number) {
    let code = duelCode();
    while (db.prepare("SELECT 1 FROM duels WHERE code = ?").get(code)) code = duelCode();
    const id = `DUEL-${randomBytes(8).toString("hex")}`;
    const now = new Date();
    const task = randomDuelTask(language, difficulty);
    const startedAt = now.toISOString();
    const studyEndsAt = new Date(now.getTime() + 60_000).toISOString();
    const solveEndsAt = new Date(now.getTime() + 240_000).toISOString();
    db.transaction(() => {
      db.prepare(
        "INSERT INTO duels (id, code, language, difficulty, task_id, status, creator_id, started_at, study_ends_at, solve_ends_at, created_at) VALUES (?, ?, ?, ?, ?, 'countdown', ?, ?, ?, ?, ?)",
      ).run(id, code, language, difficulty, task.id, userId, startedAt, studyEndsAt, solveEndsAt, startedAt);
      db.prepare(
        "INSERT INTO duel_players (duel_id, user_id, ready, joined_at) VALUES (?, ?, 1, ?)",
      ).run(id, userId, startedAt);
      db.prepare(
        "INSERT INTO duel_players (duel_id, user_id, ready, joined_at) VALUES (?, ?, 1, ?)",
      ).run(id, opponentId, startedAt);
    })();
    db.prepare("DELETE FROM duel_queue WHERE user_id IN (?, ?)").run(userId, opponentId);
    return id;
  }

  function duelState(duelId: string, userId: string) {
    const duel = refreshDuelStatus(duelId);
    const players = db.prepare(
      "SELECT dp.user_id, dp.ready, dp.passed, dp.solved_at, u.nickname FROM duel_players dp JOIN users u ON u.id = dp.user_id WHERE dp.duel_id = ?",
    ).all(duelId) as (DuelPlayerRow & { nickname: string })[];
    const mine = players.find((player) => player.user_id === userId);
    if (!mine) throw new ApiError("Вы не участвуете в этой дуели.", 403);
    const task = duel.task_id ? getTask(duel.task_id) : null;
    return {
      id: duel.id,
      code: duel.code,
      language: duel.language,
      difficulty: duel.difficulty,
      status: duel.status,
      creatorId: duel.creator_id,
      winnerId: duel.winner_id,
      startedAt: duel.started_at,
      studyEndsAt: duel.study_ends_at,
      solveEndsAt: duel.solve_ends_at,
      finishedAt: duel.finished_at,
      players: players.map((player) => ({
        id: player.user_id,
        nickname: player.nickname,
        ready: Boolean(player.ready),
        passed: Boolean(player.passed),
        solvedAt: player.solved_at,
        isMine: player.user_id === userId,
      })),
      task: task && duel.status !== "waiting"
        ? {
            id: task.id,
            title: task.title,
            topic: task.topic,
            difficulty: task.difficulty,
            summary: task.summary,
            statement: task.statement,
            fnName: task.fnName,
            starter: task.starter,
            testsCount: task.tests.length,
            tests: task.tests,
            hints: task.hints,
          }
        : null,
    };
  }

  app.post("/api/duels/rooms", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const body: unknown = req.body;
    if (
      !isRecord(body) ||
      !isProgrammingLanguage(body.language) ||
      ![1, 2, 3].includes(body.difficulty as number)
    ) {
      throw new ApiError("Выберите язык и сложность дуели.", 400);
    }
    let code = duelCode();
    while (db.prepare("SELECT 1 FROM duels WHERE code = ?").get(code)) code = duelCode();
    const id = `DUEL-${randomBytes(8).toString("hex")}`;
    const now = new Date().toISOString();
    db.transaction(() => {
      db.prepare(
        "INSERT INTO duels (id, code, language, difficulty, status, creator_id, created_at) VALUES (?, ?, ?, ?, 'waiting', ?, ?)",
      ).run(id, code, body.language, body.difficulty, userId, now);
      db.prepare(
        "INSERT INTO duel_players (duel_id, user_id, ready, joined_at) VALUES (?, ?, 0, ?)",
      ).run(id, userId, now);
    })();
    return res.status(201).json(duelState(id, userId));
  });

  app.post("/api/duels/rooms/:code/join", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const code = typeof req.params.code === "string" ? req.params.code.trim().toUpperCase() : "";
    const duel = db.prepare("SELECT * FROM duels WHERE code = ?").get(code) as DuelRow | undefined;
    if (!duel) throw new ApiError("Комната не найдена.", 404);
    if (duel.status !== "waiting") throw new ApiError("Дуэль уже началась.", 409);
    if (db.prepare("SELECT 1 FROM duel_players WHERE duel_id = ? AND user_id = ?").get(duel.id, userId)) {
      return res.json(duelState(duel.id, userId));
    }
    const count = db.prepare("SELECT COUNT(*) AS count FROM duel_players WHERE duel_id = ?").get(duel.id) as { count: number };
    if (count.count >= 2) throw new ApiError("В комнате уже два игрока.", 409);
    db.prepare(
      "INSERT INTO duel_players (duel_id, user_id, ready, joined_at) VALUES (?, ?, 0, ?)",
    ).run(duel.id, userId, new Date().toISOString());
    return res.json(duelState(duel.id, userId));
  });

  app.post("/api/duels/rooms/:code/ready", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const code = typeof req.params.code === "string" ? req.params.code.trim().toUpperCase() : "";
    const duel = db.prepare("SELECT * FROM duels WHERE code = ?").get(code) as DuelRow | undefined;
    if (!duel) throw new ApiError("Комната не найдена.", 404);
    const changed = db.prepare(
      "UPDATE duel_players SET ready = 1 WHERE duel_id = ? AND user_id = ?",
    ).run(duel.id, userId);
    if (changed.changes === 0) throw new ApiError("Вы не участвуете в этой дуели.", 403);
    return res.json(duelState(duel.id, userId));
  });

  app.post("/api/duels/rooms/:code/start", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const code = typeof req.params.code === "string" ? req.params.code.trim().toUpperCase() : "";
    const duel = db.prepare("SELECT * FROM duels WHERE code = ?").get(code) as DuelRow | undefined;
    if (!duel) throw new ApiError("Комната не найдена.", 404);
    if (duel.creator_id !== userId) throw new ApiError("Начать дуэль может создатель комнаты.", 403);
    if (duel.status !== "waiting") return res.json(duelState(duel.id, userId));
    const players = db.prepare(
      "SELECT COUNT(*) AS count, SUM(ready) AS ready FROM duel_players WHERE duel_id = ?",
    ).get(duel.id) as { count: number; ready: number };
    if (players.count !== 2 || players.ready !== 2) throw new ApiError("Оба игрока должны подтвердить готовность.", 409);
    const now = new Date();
    const task = randomDuelTask(duel.language, duel.difficulty);
    db.prepare(
      "UPDATE duels SET task_id = ?, status = 'countdown', started_at = ?, study_ends_at = ?, solve_ends_at = ? WHERE id = ?",
    ).run(task.id, now.toISOString(), new Date(now.getTime() + 60_000).toISOString(), new Date(now.getTime() + 240_000).toISOString(), duel.id);
    return res.json(duelState(duel.id, userId));
  });

  app.post("/api/duels/queue", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const body: unknown = req.body;
    if (!isRecord(body) || !isProgrammingLanguage(body.language) || ![1, 2, 3].includes(body.difficulty as number)) {
      throw new ApiError("Выберите язык и сложность дуели.", 400);
    }
    db.prepare("DELETE FROM duel_queue WHERE joined_at < ?").run(new Date(Date.now() - 10 * 60_000).toISOString());
    const candidate = db.prepare(
      "SELECT user_id FROM duel_queue WHERE user_id != ? AND language = ? AND difficulty = ? ORDER BY joined_at ASC LIMIT 1",
    ).get(userId, body.language, body.difficulty) as { user_id: string } | undefined;
    if (candidate) {
      const duelId = createMatchedDuel(userId, candidate.user_id, body.language, body.difficulty as number);
      return res.json(duelState(duelId, userId));
    }
    db.prepare(
      "INSERT INTO duel_queue (user_id, language, difficulty, joined_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET language = excluded.language, difficulty = excluded.difficulty, joined_at = excluded.joined_at",
    ).run(userId, body.language, body.difficulty, new Date().toISOString());
    return res.json({ waiting: true });
  });

  app.delete("/api/duels/queue", requireAuth, (req, res) => {
    db.prepare("DELETE FROM duel_queue WHERE user_id = ?").run(getUserId(req));
    return res.json({ ok: true });
  });

  app.get("/api/duels/queue", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const row = db.prepare("SELECT language, difficulty, joined_at FROM duel_queue WHERE user_id = ?").get(userId);
    if (!row) return res.json({ waiting: false });
    const duel = db.prepare(
      "SELECT d.id FROM duels d JOIN duel_players dp ON dp.duel_id = d.id WHERE dp.user_id = ? AND d.status = 'countdown' ORDER BY d.started_at DESC LIMIT 1",
    ).get(userId) as { id: string } | undefined;
    return res.json(duel ? duelState(duel.id, userId) : { waiting: true, queue: row });
  });

  app.get("/api/duels/:id", requireAuth, (req, res) => {
    res.json(duelState(typeof req.params.id === "string" ? req.params.id : "", getUserId(req)));
  });

  app.post("/api/duels/:id/submit", requireAuth, (req, res) => {
    const duelId = typeof req.params.id === "string" ? req.params.id : "";
    const userId = getUserId(req);
    const duel = refreshDuelStatus(duelId);
    if (duel.status !== "coding") throw new ApiError("Редактор станет доступен после минуты изучения задачи.", 409);
    const body: unknown = req.body;
    if (!isRecord(body) || typeof body.passed !== "boolean" || typeof body.code !== "string" || body.code.length > 20_000) {
      throw new ApiError("Некорректный результат дуэли.", 400);
    }
    const now = new Date().toISOString();
    db.transaction(() => {
      db.prepare(
        "UPDATE duel_players SET passed = ?, solved_at = CASE WHEN ? = 1 THEN ? ELSE solved_at END, code = ? WHERE duel_id = ? AND user_id = ?",
      ).run(body.passed ? 1 : 0, body.passed ? 1 : 0, now, body.code, duelId, userId);
      if (body.passed) {
        const winner = db.prepare(
          "SELECT user_id FROM duel_players WHERE duel_id = ? AND passed = 1 ORDER BY solved_at ASC LIMIT 1",
        ).get(duelId) as { user_id: string } | undefined;
        db.prepare("UPDATE duels SET winner_id = ? WHERE id = ?").run(winner?.user_id ?? userId, duelId);
      }
    })();
    const passedCount = db.prepare(
      "SELECT COUNT(*) AS count FROM duel_players WHERE duel_id = ? AND passed = 1",
    ).get(duelId) as { count: number };
    if (passedCount.count >= 2) {
      const winner = db.prepare(
        "SELECT user_id FROM duel_players WHERE duel_id = ? AND passed = 1 ORDER BY solved_at ASC LIMIT 1",
      ).get(duelId) as { user_id: string } | undefined;
      db.prepare(
        "UPDATE duels SET status = 'finished', winner_id = ?, finished_at = ? WHERE id = ?",
      ).run(winner?.user_id ?? null, now, duelId);
    }
    return res.json(duelState(duelId, userId));
  });

  app.get("/api/progress", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const profile = getUser(db, userId);
    return res.json(newProgress(db, userId, profile.bio.length > 0));
  });

  app.post("/api/progress/attempts", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const body: unknown = req.body;
    if (!isRecord(body) || typeof body.taskId !== "string" || typeof body.passed !== "boolean") {
      throw new ApiError("Некорректный результат проверки.", 400);
    }
    const task = getTask(body.taskId);
    if (!task) throw new ApiError("Задание не найдено.", 404);

    const before = loadProgress(db, userId);
    const levelBefore = levelInfo(totalXp(before));
    const alreadySolved = Boolean(before.completions[task.id]);
    const solvedNow = body.passed && !alreadySolved;
    const attemptCount = (before.attempts[task.id] ?? 0) + 1;
    const now = new Date().toISOString();
    const profile = getUser(db, userId);

    const outcome = db.transaction(() => {
      db.prepare("INSERT INTO attempts (user_id, task_id, passed, created_at) VALUES (?, ?, ?, ?)").run(
        userId,
        task.id,
        body.passed ? 1 : 0,
        now,
      );
      if (solvedNow) {
        db.prepare("INSERT INTO completions (user_id, task_id, completed_at, attempts) VALUES (?, ?, ?, ?)").run(
          userId,
          task.id,
          now,
          attemptCount,
        );
      }
      const { progress, newBadges } = newProgress(db, userId, profile.bio.length > 0);
      const levelAfter = levelInfo(totalXp(progress));
      return {
        progress,
        solvedNow,
        alreadySolved,
        xpGained: solvedNow ? XP_BY_DIFFICULTY[task.difficulty] : 0,
        newBadges,
        levelUp: levelAfter.number > levelBefore.number ? levelAfter : null,
      };
    })();

    return res.json(outcome);
  });

  app.get("/api/progress/drafts/:taskId", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const taskId = getTaskId(req);
    if (!getTask(taskId)) throw new ApiError("Задание не найдено.", 404);
    const row = db.prepare("SELECT code FROM drafts WHERE user_id = ? AND task_id = ?").get(userId, taskId) as { code: string } | undefined;
    return res.json({ code: row?.code ?? null });
  });

  app.put("/api/progress/drafts/:taskId", requireAuth, (req, res) => {
    const userId = getUserId(req);
    const taskId = getTaskId(req);
    if (!getTask(taskId)) throw new ApiError("Задание не найдено.", 404);
    const body: unknown = req.body;
    if (!isRecord(body) || typeof body.code !== "string" || body.code.length > MAX_DRAFT_LENGTH) {
      throw new ApiError(`Черновик должен быть строкой не длиннее ${MAX_DRAFT_LENGTH} символов.`, 400);
    }
    db.prepare(
      "INSERT INTO drafts (user_id, task_id, code, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, task_id) DO UPDATE SET code = excluded.code, updated_at = excluded.updated_at",
    ).run(userId, taskId, body.code, new Date().toISOString());
    return res.json({ ok: true });
  });

  app.use("/api", (_req, res) => res.status(404).json({ error: { message: "API-маршрут не найден." } }));

  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    if (error instanceof ApiError) {
      res.status(error.status).json({ error: { message: error.message, field: error.field } });
      return;
    }
    if (error instanceof SyntaxError && isRecord(error) && error.status === 400) {
      res.status(400).json({ error: { message: "Тело запроса должно содержать корректный JSON." } });
      return;
    }
    if (isRecord(error) && error.type === "entity.too.large") {
      res.status(413).json({ error: { message: "Запрос слишком большой." } });
      return;
    }
    console.error("API request failed:", error);
    res.status(500).json({ error: { message: "Внутренняя ошибка сервера." } });
  };
  app.use(errorHandler);

  return app;
}
