import type { ReactNode } from "react";
import { HERO_GEOMETRY } from "@/lib/constants/hero-geometry";
import { cn } from "@/lib/utils/cn";

export interface ChipData {
  id: string;
  label?: string;
  icon?: ReactNode;
}

interface ChipProps extends ChipData {
  className?: string;
  /** Fires on click — receives the chip's label (or id if no label). */
  onSelect?: (value: string) => void;
}

const G = HERO_GEOMETRY.chip;

/** Chip — dimensions sourced from `HERO_GEOMETRY.chip`. Edit there to retune.
 * Width auto-sizes to the label so each pill is exactly its sentence wide. */
export function Chip({ id, label, icon, className, onSelect }: ChipProps) {
  const value = label ?? id;
  return (
    <button
      type="button"
      onClick={onSelect ? () => onSelect(value) : undefined}
      aria-label={label ? `Select prompt: ${label}` : `Select prompt ${id}`}
      className={cn(
        "cmps-chip flex shrink-0 cursor-pointer items-center justify-center gap-2 bg-(--color-surface-2)",
        "shadow-[var(--shadow-chip-rest)]",
        "transition-[transform,box-shadow,background-color] duration-[300ms] [transition-timing-function:var(--ease-out-quint)]",
        "hover:-translate-y-[1px] hover:bg-(--color-surface-3) hover:shadow-[var(--shadow-chip-hover)]",
        className,
      )}
      style={{
        height: `${G.heightPx}px`,
        borderRadius: `${G.radiusPx}px`,
        paddingInline: `${G.paddingXPx}px`,
      }}
    >
      {icon ?? null}
      {label ? (
        <span
          className="whitespace-nowrap tracking-tight text-(--color-accent)"
          style={{ fontSize: `${G.fontSizePx}px` }}
        >
          {label}
        </span>
      ) : null}
    </button>
  );
}
