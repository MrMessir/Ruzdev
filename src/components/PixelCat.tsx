import { buildPaths, catRows, type CatMood } from "./pixelSprites";

export type { CatMood };

const cache = new Map<CatMood, ReturnType<typeof buildPaths>>();

/** Пиксельный кот RUZDEV. Для чётких пикселей берите размер, кратный 24 (24, 48, 72). */
export function PixelCat({ mood = "awake", size = 48, className = "", title }: { mood?: CatMood; size?: number; className?: string; title?: string }) {
  let paths = cache.get(mood);
  if (!paths) {
    paths = buildPaths(catRows(mood));
    cache.set(mood, paths);
  }
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={{ filter: "drop-shadow(0 0 1px #a3e635) drop-shadow(0 0 6px rgba(163,230,53,.3))" }}
    >
      {paths.map((path) => (
        <path key={path.color} d={path.d} fill={path.color} />
      ))}
    </svg>
  );
}
