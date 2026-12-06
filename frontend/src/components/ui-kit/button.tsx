import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The panel button: four variants, one primary per screen; ghost is for links inside a card. */
const buttonVariants = {
  primary:
    "bg-primary text-primary-foreground shadow-[0_6px_16px_-8px_rgba(26,76,240,.55)] hover:bg-primary/90",
  outline:
    "border border-input bg-card text-foreground hover:bg-secondary hover:border-foreground/40",
  // The ghost one lives inside the cards: on hover it takes a surface,
  // a hairline border and a soft shadow, so the reader sees that the
  // control is there and that it can be pressed.
  ghost:
    "bg-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground hover:shadow-[0_2px_10px_-6px_rgba(10,13,19,.38)]",
  danger:
    "border border-destructive/35 bg-destructive-soft text-destructive hover:bg-destructive/20",
} as const;

type ButtonVariant = keyof typeof buttonVariants;

/** The size of a button: the smallest one is for the cards. */
type ButtonSize = "xs" | "sm" | "md";

/** Button styling (variant, size, extras), shared by Button and ButtonLink so both look alike. */
function buttonClasses(
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
  unavailable = false,
): string {
  return cn(
    "inline-flex items-center justify-center gap-[7px] whitespace-nowrap rounded-idx border border-transparent font-medium transition-[background,border-color,transform] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45",
    size === "xs"
      ? "gap-[5px] px-[9px] py-1 text-[11.6px]"
      : size === "sm"
        ? "px-[11px] py-1.5 text-[12.4px]"
        : "px-[15px] py-2 text-[13.2px]",
    buttonVariants[variant],
    unavailable && "cursor-not-allowed opacity-45",
    className,
  );
}

/** The icon of a button, in the size of the button. */
function buttonIcon(Icon: LucideIcon, size: ButtonSize) {
  return (
    <Icon
      className={size === "xs" ? "size-[13.5px] shrink-0" : "size-[15.5px] shrink-0"}
      strokeWidth={1.9}
      aria-hidden
    />
  );
}

export function Button({
  children,
  variant = "primary",
  icon: Icon,
  size = "md",
  className,
  to,
  ...rest
}: {
  /** The label of the button. It may be missing: a button of only an
   * icon carries its name in the `aria-label`. */
  children?: ReactNode;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  /** The size of the button: the smallest one is for the cards. */
  size?: ButtonSize;
  /** When it is given, the control opens another view: it is a link
   * that wears the clothes of a button. */
  to?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  // A control that cannot be used stays in the tab order when it is
  // marked with `aria-disabled`: the reader can reach it and hear the
  // reason, which is the point of saying why it does not work.
  const unavailable =
    rest.disabled === true || rest["aria-disabled"] === true || rest["aria-disabled"] === "true";

  const classes = buttonClasses(variant, size, className, unavailable);

  const content = (
    <>
      {Icon && buttonIcon(Icon, size)}
      {children}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" className={classes} {...rest}>
      {content}
    </button>
  );
}

/** A link that looks like a Button and carries URL params (e.g. a list filter). */
export function ButtonLink({
  to,
  search,
  children,
  variant = "outline",
  size = "sm",
  icon: Icon,
  className,
}: {
  /** Where the link carries the reader. */
  to: string;
  /** The parameters of the address: the filter of the list it opens. */
  search?: Record<string, unknown>;
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  className?: string;
}) {
  const classes = buttonClasses(variant, size, className);

  return (
    <Link to={to} search={search} className={classes}>
      {Icon && buttonIcon(Icon, size)}
      {children}
    </Link>
  );
}
