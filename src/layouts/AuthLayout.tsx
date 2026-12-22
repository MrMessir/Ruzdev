import type { ReactNode } from "react";
import { Logo } from "../components/Logo";
import { TaskLevels } from "../components/TaskLevels";
import { Link, useLocation } from "../lib/router";

/**
 * Вход и регистрация: слева минималистичная форма, справа панель в стиле
 * главного экрана (кот, свечение) с тремя уровнями задач.
 */
export function AuthLayout({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  const { pathname, search } = useLocation();
  const isRegister = pathname === "/register";
  const tab = (active: boolean) =>
    `flex h-11 items-center justify-center rounded-full text-[15px] font-semibold transition-colors ${
      active ? "bg-forest text-lime-active shadow-[inset_0_0_0_1px_rgba(163,230,53,.28)]" : "text-mist hover:text-bone"
    }`;

  return (
    <div className="relative min-h-dvh overflow-hidden bg-coal lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(45%_55%_at_100%_0%,rgba(163,230,53,.07),transparent),radial-gradient(40%_40%_at_0%_100%,rgba(163,230,53,.04),transparent)]"
      />

      <main className="relative flex min-h-dvh flex-col px-6 py-7 sm:px-12 lg:px-14 xl:px-20">
        <Logo />
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <nav aria-label="Вход или регистрация" className="mb-10 grid grid-cols-2 rounded-full border border-line bg-graphite/80 p-1">
            <Link to={`/login${search}`} aria-current={!isRegister ? "page" : undefined} className={tab(!isRegister)}>
              Вход
            </Link>
            <Link to={`/register${search}`} aria-current={isRegister ? "page" : undefined} className={tab(isRegister)}>
              Регистрация
            </Link>
          </nav>
          {children}
        </div>
        <p className="text-center text-xs text-quiet">Продолжая, вы сохраняете прогресс в своём профиле.</p>
      </main>

      <aside className="relative hidden p-4 lg:block">
        <div className="sticky top-4 flex h-[calc(100dvh-2rem)] min-h-[640px] flex-col justify-end overflow-hidden rounded-[32px] border border-lime/15 bg-[radial-gradient(80%_60%_at_100%_0%,rgba(163,230,53,.13),transparent_65%),linear-gradient(180deg,#080a08,#050605)] p-10 shadow-[inset_0_-1px_0_rgba(196,242,79,.28),0_0_80px_rgba(163,230,53,.05)] xl:p-14">
          <img
            src="/art/hero-cat.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 w-[min(480px,78%)] select-none [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,#000_30%),linear-gradient(to_bottom,#000_72%,transparent)]"
          />
          <div className="relative max-w-md">{aside}</div>
          <TaskLevels className="relative mt-9 max-w-md" />
        </div>
      </aside>
    </div>
  );
}
