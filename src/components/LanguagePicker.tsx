import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { LANGUAGE_OPTIONS, isProgrammingLanguage } from "../game/languages";
import { Icon } from "./Icons";
import { TASKS } from "../game/tasks";
import { pluralize } from "../lib/format";

const taskCount = (languageId: string) => TASKS.filter((task) => task.language === languageId).length;

type Variant = "cards" | "list" | "menu" | "sidebar";

export function LanguagePicker({ variant = "cards" }: { variant?: Variant }) {
  const { preferredLanguage, setPreferredLanguage } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const available = LANGUAGE_OPTIONS.filter((language) => language.available);
  const comingSoon = LANGUAGE_OPTIONS.filter((language) => !language.available);
  const selected = available.find((language) => language.id === preferredLanguage);

  useEffect(() => {
    if (!open || variant !== "menu") return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, variant]);

  const changeLanguage = async (value: string) => {
    if (!isProgrammingLanguage(value) || value === preferredLanguage) {
      if (variant === "menu") setOpen(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await setPreferredLanguage(value);
      if (variant === "menu") setOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось сохранить язык.");
    } finally {
      setSaving(false);
    }
  };

  const options = available.map((language) => {
    const isSelected = language.id === preferredLanguage;
    return (
      <button
        key={language.id}
        type="button"
        aria-pressed={isSelected}
        disabled={saving}
        onClick={() => void changeLanguage(language.id)}
        className={[
          "group flex min-w-0 items-center gap-3 border text-left transition-[background-color,border-color,transform] duration-200 disabled:cursor-wait disabled:opacity-70",
          variant === "sidebar"
            ? `h-12 justify-center rounded-full px-4 text-[15px] font-semibold ${isSelected ? "border-2 border-lime-active/70 bg-[#19200c] text-bone shadow-[0_0_22px_rgba(163,230,53,.16)]" : "border border-line bg-graphite/70 text-mist hover:border-lime-active/40 hover:text-bone"}`
            : `rounded-2xl p-3.5 ${isSelected
                ? "border-lime-active/35 bg-forest/45"
                : "border-line/80 bg-graphite hover:-translate-y-0.5 hover:border-lime/30 hover:bg-raise"}`,
          variant === "cards" ? "min-h-20" : "",
        ].join(" ")}
      >
        {variant === "sidebar" ? (
          <>
            {isSelected ? (
              <>
                <Icon name="sparkle" size={17} className="text-lime-active" />
                <span>{language.label}</span>
              </>
            ) : (
              <span>{language.shortLabel}</span>
            )}
          </>
        ) : (
          <>
            <span
              className={[
                "flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-colors",
                isSelected ? "bg-forest text-lime-active" : "bg-raise text-quiet group-hover:text-bone",
              ].join(" ")}
              aria-hidden="true"
            >
              {language.shortLabel}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-bone">{language.label}</span>
              {variant === "cards" && <span className="mt-0.5 block text-xs text-mist">{taskCount(language.id)} {pluralize(taskCount(language.id), "задача", "задачи", "задач")} · браузер</span>}
            </span>
            {isSelected && <Icon name="check" size={17} className="shrink-0 text-lime-active" />}
          </>
        )}
      </button>
    );
  });

  const comingSoonLabel = (
    <p className="text-xs leading-relaxed text-mist">
      Скоро: {comingSoon.map((language) => language.label).join(" · ")}
    </p>
  );

  if (variant === "menu") {
    return (
      <div className="relative" ref={rootRef}>
        <button
          type="button"
          aria-label="Выбрать язык практики"
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpen((value) => !value)}
          className="flex h-10 items-center gap-2 rounded-md border border-line bg-graphite px-3 text-sm font-medium text-bone transition-colors hover:bg-raise"
        >
          <span className="flex size-6 items-center justify-center rounded-sm bg-forest text-[10px] font-bold text-lime-active">
            {selected?.shortLabel}
          </span>
          <span className="hidden min-[380px]:inline">{selected?.label}</span>
          <Icon name="chevron" size={15} className={`text-mist transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
        </button>
        {open && (
          <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-lg border border-line bg-graphite p-3">
            <p className="mb-2 px-1 text-xs font-semibold text-quiet">ЯЗЫК ПРАКТИКИ</p>
            <div className="space-y-2">{options}</div>
            <div className="mt-3 border-t border-line pt-3">{comingSoonLabel}</div>
            {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className={`text-sm font-semibold text-bone ${variant === "sidebar" ? "text-base" : ""}`}>{variant === "cards" ? "Выберите язык" : "Язык практики"}</p>
      <div className={variant === "cards" || variant === "sidebar" ? "flex gap-2" : "space-y-2"}>{options}</div>
      {variant === "sidebar" ? <p className="text-xs text-quiet">Другие языки — скоро</p> : comingSoonLabel}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
