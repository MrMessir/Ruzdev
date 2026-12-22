import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { LinkButton } from "../components/Button";
import { Icon } from "../components/Icons";
import { Logo } from "../components/Logo";
import { Link, useLocation } from "../lib/router";

const navLinks = [
  { label: "Практика", to: "/#practice" },
  { label: "Соревнования", to: "/#contests" },
  { label: "Проекты", to: "/#projects" },
  { label: "Как это работает", to: "/#how" },
];

function PublicHeader() {
  const { user } = useAuth();
  const { pathname, hash } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname, hash]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const actions = user ? (
    <Link
      to="/app"
      aria-label={`Рабочее пространство: ${user.nickname}`}
      className="inline-flex h-11 items-center gap-3 rounded-full border border-line bg-graphite pl-1.5 pr-5 transition-colors hover:border-lime-active/50"
    >
      <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-[#18240f] text-sm font-bold text-lime-active">
        {(Array.from(user.nickname.trim())[0] ?? "?").toUpperCase()}
      </span>
      <span className="max-w-[10rem] truncate text-sm font-semibold">{user.nickname}</span>
    </Link>
  ) : (
    <>
      <LinkButton to="/login" variant="secondary" size="md">
        Войти
      </LinkButton>
      <LinkButton to="/register" size="md">
        Начать бесплатно
      </LinkButton>
    </>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-sidebar/85 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Logo />
        <nav aria-label="Основная навигация" className="hidden items-center gap-1 lg:flex">
          {navLinks.map((l) => (
            <Link key={l.to} to={l.to} className="rounded-full px-4 py-2 text-[15px] text-mist transition-colors hover:bg-raise hover:text-bone">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">{actions}</div>
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-full border border-line text-mist transition-colors hover:bg-raise hover:text-bone lg:hidden"
          aria-label={open ? "Закрыть меню" : "Открыть меню"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name={open ? "close" : "menu"} />
        </button>
      </div>
      {open && (
        <div id="mobile-menu" className="border-t border-line bg-sidebar lg:hidden">
          <nav aria-label="Мобильная навигация" className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4 sm:px-8">
            {navLinks.map((l) => (
              <Link key={l.to} to={l.to} className="rounded-xl px-3 py-3 text-base text-bone hover:bg-raise hover:text-lime-active">
                {l.label}
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-3 lg:hidden">{actions}</div>
          </nav>
        </div>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line bg-sidebar">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-mist">
            RUZDEV помогает учиться программированию через практику, задачи и соревнования.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-bone">Платформа</h2>
          <ul className="mt-3 space-y-2 text-sm text-mist">
            {navLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="hover:text-lime-active">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-bone">Аккаунт</h2>
          <ul className="mt-3 space-y-2 text-sm text-mist">
            <li>
              <Link to="/login" className="hover:text-lime-active">
                Войти
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-lime-active">
                Создать профиль
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-5 text-sm text-mist sm:px-8">
          © 2026 RUZDEV. Соревнования и Fake Freelance ещё в разработке.
        </p>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
