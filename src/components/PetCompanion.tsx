export function PetCompanion() {
  return (
    <figure className="flex items-center gap-3 border-t border-line pt-4">
      <svg viewBox="0 0 112 90" role="img" aria-label="Чёрный кот с зелёными глазами" className="h-[4.5rem] w-20 shrink-0">
        <rect x="1" y="1" width="110" height="88" rx="8" fill="#171d16" />
        <path d="m22 44-4-27 24 15c9-3 19-3 28 0l24-15-4 27c4 5 6 11 6 17 0 17-13 25-38 25S20 78 20 61c0-6 1-12 2-17Z" fill="#090b09" stroke="#252d23" strokeWidth="2" strokeLinejoin="round" />
        <path d="M35 54c5-5 10-5 15 0m12 0c5-5 10-5 15 0" fill="none" stroke="#a0bd55" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="43" cy="55" r="1.8" fill="#a0bd55" />
        <circle cx="69" cy="55" r="1.8" fill="#a0bd55" />
        <path d="m52 63 4 3 4-3m-4 3v4m0 0c-4 4-8 4-11 0m11 0c4 4 8 4 11 0" fill="none" stroke="#92998f" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M32 68h14m-14 5h11m23-5h14m-14 5h11" stroke="#252d23" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M47 80h18" stroke="#86a83b" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <figcaption className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[.12em] text-quiet">Компаньон</p>
        <p className="mt-1 text-sm font-semibold text-bone">Кот RUZDEV</p>
        <p className="mt-1 text-xs leading-relaxed text-mist">Визуальный спутник. Пока без игровых механик.</p>
      </figcaption>
    </figure>
  );
}
