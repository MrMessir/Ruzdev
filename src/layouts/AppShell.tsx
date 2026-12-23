import { useState, type ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { Icon, type IconName } from "../components/Icons";
import { Logo } from "../components/Logo";
import { LanguagePicker } from "../components/LanguagePicker";
import { Link, NavLink, useLocation, useNavigate } from "../lib/router";
import { TopBar } from "./TopBar";

const items: { to: string; label: string; short: string; icon: IconName; soon?: boolean; end?: boolean }[] = [
  { to: "/app", label: "Главная", short: "Главная", icon: "home", end: true },
  { to: "/practice", label: "Практика", short: "Практика", icon: "code" },
  { to: "/contests", label: "Соревнования", short: "Контесты", icon: "trophy" },
  { to: "/freelance", label: "Fake Freelance", short: "Freelance", icon: "briefcase", soon: true },
  { to: "/profile", label: "Профиль", short: "Профиль", icon: "user", end: true },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // На страницах с редактором кода (задание, соревнования) нужен чистый фон.
  const wallpaper = !/^\/(practice\/.+|contests)$/.test(pathname);
  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const handleLogout = async () => {
    setLeaving(true);
    setLogoutError(null);
    try {
      await logout();
      navigate("/", { replace: true });
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Не удалось завершить сеанс.");
      setLeaving(false);
    }
  };

  return (
    <div className={`min-h-dvh bg-coal lg:grid lg:grid-cols-[16.6rem_minmax(0,1fr)] ${wallpaper ? "wallpaper" : ""}`}>
      {/* Боковая панель: компьютер */}
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-hidden border-r border-line bg-sidebar lg:flex">
        <img
          src="/art/side-pixels.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 w-[116px] select-none [mask-image:linear-gradient(to_bottom,transparent,#000_30%),linear-gradient(to_right,transparent,#000_35%)] [mask-composite:intersect]"
        />
        <div className="relative px-7 pb-5 pt-8">
          <Logo to="/app" />
        </div>
        <nav aria-label="Разделы" className="relative space-y-1 px-[18px] pt-3">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex h-[52px] items-center gap-3.5 whitespace-nowrap rounded-xl px-4 text-[14.5px] transition-colors ${
                  isActive
                    ? "bg-gradient-to-r from-lime/20 to-lime/[0.03] font-semibold text-lime-active before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-lime-soft before:shadow-[0_0_12px_#c8f65a]"
                    : "text-mist hover:bg-raise hover:text-bone"
                }`
              }
            >
              <Icon name={item.icon} size={22} className="shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.soon && <span className="shrink-0 rounded-full border border-lime/25 bg-forest/70 px-2 py-0.5 text-[11.5px] font-medium text-lime">Скоро</span>}
            </NavLink>
          ))}
        </nav>
        <div className="relative mx-[18px] mt-6 border-t border-line px-2 pt-6">
          <LanguagePicker variant="sidebar" />
        </div>
        <div className="relative mt-auto space-y-1 border-t border-line px-[18px] pb-6 pt-4">
          {user && (
            <Link to="/profile" className="flex items-center gap-3 rounded-xl p-2 hover:bg-raise">
              <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-full border border-lime/15 bg-[#18240f] text-lg font-bold text-lime-active">
                {(Array.from(user.nickname.trim())[0] ?? "?").toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold">{user.nickname}</span>
                <span className="block truncate text-xs text-mist">{user.email}</span>
              </span>
            </Link>
          )}
          <Link to="/profile#settings" className="flex items-center gap-4 rounded-xl px-3 py-2.5 text-[15px] text-mist hover:bg-raise hover:text-bone">
            <Icon name="gear" size={22} />
            Настройки
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={leaving}
            className="flex w-full items-center gap-4 rounded-xl px-3 py-2.5 text-[15px] text-mist hover:bg-raise hover:text-danger disabled:opacity-50"
          >
            <Icon name="logout" size={22} />
            Выйти
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Верхняя панель: телефон */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-sidebar px-4 lg:hidden">
          <Logo to="/app" className="[&_svg]:size-8 [&_span]:text-lg" />
          <div className="flex items-center gap-2">
            <LanguagePicker variant="menu" />
            <Link to="/profile#settings" aria-label="Настройки" className="flex size-10 items-center justify-center rounded-full text-mist transition-colors hover:bg-raise hover:text-lime-active">
              <Icon name="gear" />
            </Link>
          </div>
        </header>

        <TopBar />

        {logoutError && (
          <p role="alert" className="mx-auto max-w-5xl px-5 pb-3 text-sm text-danger sm:px-9">
            {logoutError}
          </p>
        )}
        <div className="w-full max-w-[1720px] px-5 pb-28 sm:px-9 lg:pb-12 lg:pr-5">{children}</div>
      </div>

      {/* Нижняя навигация: телефон */}
      <nav aria-label="Разделы" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-xs ${isActive ? "font-semibold text-lime-active" : "text-quiet hover:text-bone"}`}
          >
            <Icon name={item.icon} size={22} />
            {item.short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
