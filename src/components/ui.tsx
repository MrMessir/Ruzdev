import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icons";

export function Badge({ children, tone = "lime" }: { children: ReactNode; tone?: "lime" | "muted" | "dark" }) {
  const tones = {
    lime: "border-lime-active/20 bg-forest/50 text-lime-active",
    muted: "border-line bg-raise text-mist",
    dark: "border-line bg-raise text-mist",
  };
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-1 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function InfoNotice({ children }: { children: ReactNode }) {
  return (
    <div role="note" className="flex gap-3 rounded-lg border border-line bg-raise p-4 text-sm leading-relaxed text-bone/90">
      <Badge>Важно</Badge>
      <p>{children}</p>
    </div>
  );
}

const avatarSizes = { sm: "size-10 text-sm", md: "size-14 text-xl", lg: "size-24 text-4xl" };

export function Avatar({ name, size = "md" }: { name: string; size?: keyof typeof avatarSizes }) {
  const initial = (Array.from(name.trim())[0] ?? "?").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-lime/15 bg-[#18240f] font-bold text-lime-active ${avatarSizes[size]}`}
    >
      {initial}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-graphite p-6">
      <span className="flex size-11 items-center justify-center rounded-xl bg-raise text-mist">
        <Icon name={icon} size={22} />
      </span>
      <h3 className="text-base font-semibold">{title}</h3>
      {children && <p className="max-w-md text-sm leading-relaxed text-mist">{children}</p>}
      {action}
    </div>
  );
}

export function FullScreenLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-mist">
        <span className="size-3 animate-spin rounded-full border border-lime-active border-r-transparent" aria-hidden="true" />
        <span>Загрузка…</span>
      </div>
    </div>
  );
}
