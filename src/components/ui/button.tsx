import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "gold" | "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  /** The one thing to do next on a page. Never more than one in view. */
  gold: "bg-gold text-navy shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_8px_18px_-10px_rgb(212_175_98/0.9)] hover:bg-gold-bright",
  primary: "bg-solid text-on-solid hover:bg-solid-hover",
  secondary:
    "border border-line-strong bg-surface text-fg hover:border-fg/60 hover:bg-sunken dark:hover:border-gold",
  ghost: "text-soft hover:bg-sunken hover:text-fg",
  danger: "bg-danger-solid text-white hover:brightness-110",
};

const SIZES: Record<Size, string> = {
  // Taller on phones, where it is pressed with a thumb.
  sm: "h-10 px-3 text-sm sm:h-8",
  md: "h-11 px-4 text-sm sm:h-10",
  lg: "h-12 px-6 text-base",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

/** Button looks for a link, e.g. `<Link className={buttonClass("secondary")}>`. */
export function buttonClass(
  variant: Variant = "primary",
  size: Size = "md",
  className?: string,
): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}
