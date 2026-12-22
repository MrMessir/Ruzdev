import { buildPaths, SPRITES, type PixelIconName } from "./pixelSprites";

export type { PixelIconName };

const cache = new Map<PixelIconName, ReturnType<typeof buildPaths>>();

/**
 * Пиксельная иконка. Для чётких пикселей берите размер, кратный 12 (24, 36, 48).
 * Иконки с символом «#» (меню, кубок, галочка) красятся через `color` / text-* классы.
 */
export function PixelIcon({
  name,
  size = 24,
  className = "",
  title,
}: {
  name: PixelIconName;
  size?: number | string;
  className?: string;
  title?: string;
}) {
  let paths = cache.get(name);
  if (!paths) {
    paths = buildPaths(SPRITES[name]);
    cache.set(name, paths);
  }
  return (
    <svg
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
    >
      {paths.map((path) => (
        <path key={path.color} d={path.d} fill={path.color} />
      ))}
    </svg>
  );
}
