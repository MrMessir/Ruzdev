import type { SVGProps } from "react";
import { iconPaths, type IconName } from "./iconPaths";

export type { IconName };

/**
 * Линейные иконки RUZDEV (набор описан в iconPaths.ts).
 * Цвет — через currentColor, толщина линии — `strokeWidth`; `filled` закрашивает форму
 * (для play, pause, stop, crown и т. п.).
 */
export function Icon({
  name,
  size = 20,
  strokeWidth = 1.8,
  filled = false,
  ...rest
}: { name: IconName; size?: number; strokeWidth?: number; filled?: boolean } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {iconPaths(name).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-4 animate-spin border-2 border-current border-t-transparent ${className}`}
    />
  );
}

/** Столбики этапа: заполненный глиф, как на макете. */
export function BarsGlyph({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
      <rect x="4" y="18" width="6" height="10" rx="1.2" />
      <rect x="13" y="12" width="6" height="16" rx="1.2" />
      <rect x="22" y="5" width="6" height="23" rx="1.2" />
    </svg>
  );
}
