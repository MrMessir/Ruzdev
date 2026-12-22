import { Icon, type IconName } from "./Icons";

export type TileState = "done" | "active" | "idle";

const STYLES: Record<TileState, string> = {
  // пройдено: сплошная лаймовая плитка
  done: "border-lime-active/70 bg-lime text-ink shadow-[0_0_14px_rgba(163,230,53,.32)]",
  // «вы здесь» / выбрано: тёмно-зелёная плитка с лаймовой рамкой
  active: "border-lime-active bg-forest text-lime-active shadow-[0_0_16px_rgba(163,230,53,.4)]",
  // остальное: спокойная графитовая плитка; при наведении на родителя с `group` подсвечивается
  idle: "border-line bg-raise text-mist shadow-[inset_0_1px_0_rgba(255,255,255,.05)] group-hover:border-lime-active/50 group-hover:text-bone",
};

/** Плитка с иконкой в стиле дизайн-системы. Размер задаётся классом (`size-10` и т. п.). */
export function IconTile({ name, state = "idle", className = "" }: { name: IconName; state?: TileState; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex aspect-square items-center justify-center rounded-[24%] border transition-colors ${STYLES[state]} ${className}`}>
      <Icon name={name} strokeWidth={1.8} className="size-[52%]" />
    </span>
  );
}
