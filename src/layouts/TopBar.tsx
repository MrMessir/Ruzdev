import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { Icon, type IconName } from "../components/Icons";
import { Link, useNavigate } from "../lib/router";

/** Кнопка в шапке с небольшой всплывающей панелью. Закрывается по клику снаружи и по Esc. */
function HeaderPopover({
  icon,
  label,
  title,
  bordered,
  className = "",
  children,
}: {
  icon: IconName;
  label: string;
  title: string;
  bordered?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className={`relative ${className}`} ref={rootRef}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
        className={`flex size-12 items-center justify-center rounded-full text-bone/90 transition-colors hover:text-lime-active ${
          bordered ? "border border-line bg-graphite hover:border-lime-active/40" : "hover:bg-raise"
        }`}
      >
        <Icon name={icon} size={23} />
      </button>
      {open && (
        <div role="dialog" aria-label={title} className="absolute right-0 top-full z-30 mt-3 w-64 rounded-2xl border border-line bg-graphite p-4 shadow-2xl">
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-mist">{children}</p>
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = query.trim();
    navigate(`/practice${value ? `?q=${encodeURIComponent(value)}` : ""}`);
  };

  return (
    <div className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-9 lg:h-[110px] lg:flex-nowrap lg:py-0">
      <form
        onSubmit={onSearch}
        role="search"
        aria-label="Поиск по заданиям"
        className="flex h-[52px] min-w-0 flex-1 items-center gap-3 rounded-full border border-line bg-graphite/80 px-5 transition-colors focus-within:border-lime-active/50 lg:max-w-[508px]"
      >
        <Icon name="search" size={22} className="shrink-0 text-bone/90" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск по заданиям…"
          aria-label="Название, тема или описание задания"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-bone outline-none placeholder:text-quiet [&::-webkit-search-cancel-button]:hidden"
        />
      </form>

      <div className="ml-auto flex items-center gap-2 sm:gap-4">
        <HeaderPopover icon="bell" label="Уведомления" title="Уведомления" bordered>
          Пока уведомлений нет. Здесь появятся важные события платформы.
        </HeaderPopover>
        <HeaderPopover icon="sun" label="Тема оформления" title="Светлая тема" className="hidden sm:block">
          Скоро. Пока доступна только тёмная тема.
        </HeaderPopover>
        {user && (
          <Link
            to="/profile"
            aria-label={`Профиль: ${user.nickname}`}
            className="flex size-11 items-center justify-center rounded-full border border-lime/20 bg-[#18240f] text-lg font-bold text-lime-active transition-colors hover:border-lime-active/60"
          >
            {(Array.from(user.nickname.trim())[0] ?? "?").toUpperCase()}
          </Link>
        )}
      </div>
    </div>
  );
}
