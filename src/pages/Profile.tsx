import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { Button, LinkButton } from "../components/Button";
import { Field, TextAreaField } from "../components/Field";
import { Icon } from "../components/Icons";
import { BadgeGrid, ProgressBar } from "../components/game";
import { Avatar, Badge, EmptyState, InfoNotice } from "../components/ui";
import { LanguagePicker } from "../components/LanguagePicker";
import { useGame } from "../game/GameContext";
import { COURSE_XP, STARTING_RATING, solvedCount } from "../game/rules";
import { TASKS, XP_BY_DIFFICULTY, getTask } from "../game/tasks";
import { LANGUAGE_OPTIONS } from "../game/languages";
import { formatDate, formatDateTime } from "../lib/format";
import { Link, useLocation, useNavigate } from "../lib/router";
import { usePageTitle } from "../lib/usePageTitle";
import { BIO_MAX, validateBio, validateNickname } from "../lib/validation";
import { AuthError, type ActivityKind } from "../types";

const activityLabels: Record<ActivityKind, string> = {
  profile_created: "Профиль создан",
  signed_in: "Вход в аккаунт",
  profile_updated: "Профиль обновлён",
  settings_updated: "Настройки изменены",
};

function Section({ id, title, children, aside }: { id?: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id ?? title}-h`} className="scroll-mt-24 border-t border-line py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${id ?? title}-h`} className="text-xl font-bold">
          {title}
        </h2>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description: string; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <p id="toggle-label" className="font-medium">{label}</p>
        <p className="mt-1 text-sm text-mist">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby="toggle-label"
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50 ${checked ? "border-lime bg-lime" : "border-line bg-raise"}`}
      >
        <span className={`absolute top-0.5 size-5 rounded-full transition-all ${checked ? "left-[calc(100%-1.375rem)] bg-white" : "left-0.5 bg-mist"}`} />
      </button>
    </div>
  );
}

export default function Profile() {
  usePageTitle("Профиль");
  const { user, activity, logout, updateProfile, updateSettings, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { progress, level } = useGame();

  const [nickname, setNickname] = useState(user?.nickname ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [errors, setErrors] = useState<{ nickname?: string; bio?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState<"logout" | "delete" | null>(null);

  // Прокрутка к якорю после загрузки (например, при открытии /profile#settings).
  useEffect(() => {
    if (hash.length > 1) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash]);

  if (!user) return null;

  const dirty = nickname.trim() !== user.nickname || bio.trim() !== user.bio;

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    const next = { nickname: validateNickname(nickname), bio: validateBio(bio) };
    setErrors(next);
    setSaved(false);
    if (next.nickname || next.bio) return;
    setSaving(true);
    try {
      const updated = await updateProfile({ nickname, bio });
      setNickname(updated.nickname);
      setBio(updated.bio);
      setSaved(true);
    } catch (err) {
      if (err instanceof AuthError && err.field === "nickname") setErrors({ nickname: err.message });
      else setErrors({ form: err instanceof Error ? err.message : "Не удалось сохранить изменения." });
    } finally {
      setSaving(false);
    }
  };

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
    setTimeout(() => setCopied(null), 2000);
  };

  const onLogout = async () => {
    setBusy("logout");
    setAccountError(null);
    try {
      await logout();
      navigate("/", { replace: true });
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Не удалось завершить сеанс.");
      setBusy(null);
    }
  };

  const onDelete = async () => {
    setBusy("delete");
    setAccountError(null);
    try {
      await deleteAccount();
      navigate("/", { replace: true });
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Не удалось удалить профиль.");
      setBusy(null);
    }
  };

  const onSettingsChange = async (showFirstSteps: boolean) => {
    setSavingSettings(true);
    setSettingsError(null);
    try {
      await updateSettings({ showFirstSteps });
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : "Не удалось сохранить настройки.");
    } finally {
      setSavingSettings(false);
    }
  };

  let duelWins = 0;
  let duelLosses = 0;
  try {
    const duelHistory = JSON.parse(localStorage.getItem("ruzdev_duel_history") ?? "[]");
    if (Array.isArray(duelHistory)) {
      duelWins = duelHistory.filter((item) => item?.status === "won").length;
      duelLosses = duelHistory.filter((item) => item?.status === "lost").length;
    }
  } catch {
    duelWins = 0;
    duelLosses = 0;
  }

  const xp = level.xp;
  const solved = solvedCount(progress);
  const earnedBadges = Object.keys(progress.badges).length;
  const taskProgress = TASKS.length > 0 ? solved / TASKS.length : 0;
  const profileStrength = Math.min(
    100,
    20 +
      (user.bio.trim() ? 20 : 0) +
      (solved > 0 ? 20 : 0) +
      Math.round(taskProgress * 20) +
      Math.round(Math.min(1, earnedBadges / 7) * 20),
  );

  return (
    <div className="space-y-8">
      {accountError && (
        <p role="alert" className="rounded-[16px] border border-danger/60 bg-danger/10 p-4 text-sm text-danger">
          {accountError}
        </p>
      )}

      <header className="relative overflow-hidden rounded-[28px] border border-lime/20 bg-[radial-gradient(70%_100%_at_100%_0%,rgba(163,230,53,.12),transparent_60%),linear-gradient(180deg,#10130f,#090a09)] px-6 py-7 sm:px-8 sm:py-8">
        <div className="relative grid items-center gap-7 md:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="flex min-w-0 items-center gap-5">
            <span className="relative shrink-0">
              <Avatar name={user.nickname} size="lg" />
              <span className="absolute bottom-1 right-1 size-3.5 rounded-full border-2 border-[#0d0f0e] bg-lime-deep" aria-label="Аккаунт активен" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[.14em] text-lime-active">RUZDEV / Профиль</p>
              <h1 className="heading mt-2 break-words text-3xl sm:text-4xl">{user.nickname}</h1>
              <p className="mt-2 break-all text-sm text-mist">{user.email}</p>
              <p className="mt-2 text-xs text-quiet">В RUZDEV с {formatDate(user.createdAt)}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
            <LinkButton to="/profile#edit" variant="soft" size="lg" block>
              <Icon name="edit" size={18} />
              Редактировать профиль
            </LinkButton>
            <Button variant="secondary" size="lg" block onClick={onLogout} loading={busy === "logout"}>
              <Icon name="logout" size={18} />
              Выйти
            </Button>
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Основная статистика">
        {[
          { icon: "check" as const, label: "Решено задач", value: solved, note: `из ${TASKS.length}` },
          { icon: "zap" as const, label: "Опыт", value: xp, note: `из ${COURSE_XP} XP курса` },
          { icon: "calendar" as const, label: "Дни занятий", value: progress.activeDays.length, note: progress.activeDays.length === 1 ? "день активности" : "дней активности" },
          { icon: "trophy" as const, label: "Рейтинг", value: STARTING_RATING + duelWins * 25 - duelLosses * 10, note: `${duelWins} побед · ${duelLosses} поражений` },
        ].map((stat) => (
          <div key={stat.label} className="rounded-[20px] border border-line bg-graphite p-5">
            <div className="flex items-center gap-3 text-sm text-mist">
              <Icon name={stat.icon} size={22} className="text-lime-active" />
              {stat.label}
            </div>
            <p className="mt-4 text-[32px] font-bold leading-none tabular-nums">{stat.value}</p>
            <p className="mt-2 text-xs text-quiet">{stat.note}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,.65fr)]">
        <section className="rounded-[22px] border border-line bg-graphite p-5 sm:p-6" aria-labelledby="level-progress">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.12em] text-lime-active">Текущий этап</p>
              <h2 id="level-progress" className="heading mt-2 text-2xl">{level.name}</h2>
            </div>
            <div className="flex size-14 items-center justify-center rounded-full border border-lime-active/25 bg-forest/40 font-mono text-sm text-lime-active">
              {String(level.number).padStart(2, "0")}
            </div>
          </div>
          <div className="mt-5">
            <ProgressBar value={level.progress} label="Прогресс до следующего этапа" />
            <p className="mt-3 text-sm text-mist">
              {level.next
                ? `До этапа «${level.next.name}» осталось ${level.remaining} XP`
                : "Все этапы текущей версии пройдены."}
            </p>
          </div>
        </section>

        <aside className="rounded-[22px] border border-line bg-graphite p-5 sm:p-6" aria-labelledby="profile-strength">
          <div className="flex items-center justify-between">
            <h2 id="profile-strength" className="text-base font-semibold">Сила профиля</h2>
            <p className="font-mono text-xl text-lime-active">{profileStrength}%</p>
          </div>
          <div className="mt-4">
            <ProgressBar value={profileStrength / 100} label="Заполненность профиля" />
          </div>
          <p className="mt-3 text-sm leading-relaxed text-mist">
            {profileStrength === 100
              ? "Профиль полностью прокачан."
              : "Добавьте описание, решите задачи и получите больше значков."}
          </p>
        </aside>
      </div>

      <section className="grid gap-5 lg:grid-cols-2" aria-label="Дополнительная информация">
        <div className="rounded-[22px] border border-line bg-graphite p-5 sm:p-6">
          <h2 className="text-lg font-bold">О себе</h2>
          <p className="mt-3 min-h-12 text-sm leading-relaxed text-mist">{user.bio || "Расскажите о своих целях и что хотите освоить."}</p>
          <div className="mt-5 border-t border-line pt-4">
            <button type="button" onClick={onCopy} aria-label="Скопировать ID профиля" className="inline-flex max-w-full items-center gap-2 text-xs text-quiet hover:text-lime-active">
              <span className="truncate font-mono">ID {user.id}</span>
              <Icon name={copied === "ok" ? "check" : "copy"} size={15} />
            </button>
            <span className="sr-only" aria-live="polite">{copied === "ok" ? "Скопировано" : copied === "fail" ? "Не удалось скопировать" : ""}</span>
          </div>
        </div>
        <div className="rounded-[22px] border border-line bg-graphite p-5 sm:p-6">
          <h2 className="text-lg font-bold">Прогресс по языкам</h2>
          <div className="mt-4 space-y-4">
            {LANGUAGE_OPTIONS.filter((language) => language.available).map((language) => {
              const languageTasks = TASKS.filter((task) => task.language === language.id);
              const languageSolved = languageTasks.filter((task) => progress.completions[task.id]).length;
              const ratio = languageTasks.length > 0 ? languageSolved / languageTasks.length : 0;
              return (
                <div key={language.id}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">{language.label}</p>
                    <p className="font-mono text-xs text-mist">{languageSolved}/{languageTasks.length}</p>
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={ratio} label={`Прогресс на ${language.label}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Section id="done" title="История активности" aside={
        <Link to="/practice" className="text-sm font-medium text-lime-active hover:text-lime-soft">
          К практике <span aria-hidden="true">→</span>
        </Link>
      }>
        {activity.length === 0 && solvedCount(progress) === 0 ? (
          <EmptyState
            icon="code"
            title="Пока ничего не решено"
            action={
              <LinkButton to="/practice" size="sm">
                Решить первое задание
              </LinkButton>
            }
          >
            Здесь появятся решённые задания: название, дата и сколько попыток понадобилось. Дней занятий: {progress.activeDays.length}.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {[
              ...activity.map((item) => ({
                id: item.id,
                at: item.at,
                label: activityLabels[item.kind],
                detail: "",
                href: undefined,
                xp: undefined,
              })),
              ...Object.entries(progress.completions)
                .filter(([id]) => getTask(id))
                .map(([id, completion]) => {
                  const task = getTask(id)!;
                  return {
                    id: `task-${id}`,
                    at: completion.at,
                    label: `Решено: ${task.title}`,
                    detail: `${task.topic} · попыток: ${completion.attempts}`,
                    href: `/practice/${id}`,
                    xp: XP_BY_DIFFICULTY[task.difficulty],
                  };
                }),
            ]
              .sort((a, b) => b.at.localeCompare(a.at))
              .slice(0, 12)
              .map((item) => (
                <li key={item.id}>
                  {item.href ? (
                    <Link to={item.href} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:text-lime-active">
                      <span className="min-w-0 flex-1 text-sm font-medium">{item.label}</span>
                      <span className="text-xs text-mist">{item.detail} · {formatDateTime(item.at)}</span>
                      {item.xp !== undefined && <span className="font-mono text-xs text-lime-active">+{item.xp} XP</span>}
                    </Link>
                  ) : (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                      <span className="min-w-0 flex-1 text-sm font-medium">{item.label}</span>
                      <span className="text-xs text-mist">{formatDateTime(item.at)}</span>
                    </div>
                  )}
                </li>
              ))}
          </ul>
        )}
      </Section>

      <Section id="badges" title="Значки">
        <div className="rounded-[22px] border border-line bg-graphite px-5 py-2 sm:px-6">
          <BadgeGrid progress={progress} hasBio={user.bio.length > 0} />
        </div>
      </Section>

      <Section id="edit" title="О себе">
        <div className="rounded-[22px] border border-line bg-graphite p-5 sm:p-6">
          <form onSubmit={onSave} noValidate className="max-w-xl space-y-5">
            {errors.form && (
              <p role="alert" className="rounded-sm border border-danger/60 bg-danger/10 p-3 text-sm text-danger">
                {errors.form}
              </p>
            )}
            <Field id="nickname" label="Никнейм" autoComplete="username" value={nickname} error={errors.nickname} onChange={(e) => { setNickname(e.target.value); setSaved(false); }} />
            <TextAreaField id="bio" label="Краткое описание" value={bio} max={BIO_MAX} error={errors.bio} placeholder="Чему учитесь, что хотите освоить" hint="Необязательно. Видно только вам." onChange={(e) => { setBio(e.target.value); setSaved(false); }} />
            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" loading={saving} disabled={!dirty}>
                {saving ? "Сохраняем…" : "Сохранить изменения"}
              </Button>
              {dirty && !saving && (
                <Button variant="ghost" onClick={() => { setNickname(user.nickname); setBio(user.bio); setErrors({}); }}>
                  Отменить
                </Button>
              )}
              {saved && !dirty && (
                <p role="status" className="flex items-center gap-2 text-sm text-lime-deep">
                  <Icon name="check" size={16} /> Изменения сохранены
                </p>
              )}
            </div>
          </form>
        </div>
      </Section>

      <Section id="portfolio" title="Портфолио" aside={<Badge tone="muted">Скоро</Badge>}>
        <EmptyState
          icon="briefcase"
          title="В портфолио пока пусто"
          action={
            <Button variant="secondary" size="sm" disabled>
              Добавить проект · скоро
            </Button>
          }
        >
          Проекты из раздела Fake Freelance и решённые задачи будут появляться здесь автоматически.
        </EmptyState>
      </Section>

      <Section id="settings" title="Настройки аккаунта">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,.65fr)]">
          <div className="space-y-5 rounded-[22px] border border-line bg-graphite p-5 sm:p-6">
            <InfoNotice>Профиль, прогресс и черновики сохраняются в локальной базе SQLite. Пароль хранится в виде хэша, а авторизация использует защищённую cookie-сессию.</InfoNotice>
            {settingsError && <p role="alert" className="text-sm text-danger">{settingsError}</p>}
            <Toggle
              checked={user.settings.showFirstSteps}
              onChange={(v) => void onSettingsChange(v)}
              disabled={savingSettings}
              label="Блок «Первые шаги»"
              description="Показывать чек-лист на главном экране."
            />
            <div className="space-y-5 border-t border-line pt-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">Смена email и пароля</p>
                  <p className="mt-1 text-sm text-mist">Пока недоступна.</p>
                </div>
                <Badge tone="muted">Скоро</Badge>
              </div>
            </div>
            <div className="border-t border-line pt-5">
              <p className="font-medium">Удалить профиль</p>
              <p className="mt-1 text-sm text-mist">Профиль и связанные данные будут удалены из базы.</p>
              {confirmDelete ? (
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button variant="danger" onClick={onDelete} loading={busy === "delete"}>
                    Да, удалить
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirmDelete(false)} disabled={busy === "delete"}>
                    Отмена
                  </Button>
                </div>
              ) : (
                <Button variant="danger" className="mt-4" onClick={() => setConfirmDelete(true)}>
                  Удалить профиль
                </Button>
              )}
            </div>
          </div>
          <div className="rounded-[22px] border border-line bg-graphite p-5 sm:p-6">
            <LanguagePicker variant="cards" />
          </div>
        </div>
      </Section>
    </div>
  );
}
