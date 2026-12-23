import { Link } from "../lib/router";

/** Знак RUZDEV: четырёхлучевая «пиксельная» звезда с мягким свечением. */
function BrandMark() {
  return (
    <svg
      viewBox="0 0 40 40"
      width="44"
      height="44"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className="shrink-0 text-lime-soft drop-shadow-[0_0_10px_rgba(196,242,79,.55)]"
    >
      <rect x="18" y="1" width="4" height="10" />
      <rect x="18" y="29" width="4" height="10" />
      <rect x="1" y="18" width="10" height="4" />
      <rect x="29" y="18" width="10" height="4" />
      <rect x="11" y="15" width="18" height="10" />
      <rect x="15" y="11" width="10" height="18" />
    </svg>
  );
}

export function Logo({ className = "", to = "/" }: { className?: string; to?: string }) {
  return (
    <Link to={to} aria-label="RUZDEV — на главную" className={`inline-flex items-center gap-3 ${className}`}>
      <BrandMark />
      <span className="text-[22px] font-extrabold tracking-tight text-white">RUZDEV</span>
    </Link>
  );
}
