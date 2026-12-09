import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "outline" | "selected" | "danger" | "link";

export function Button({
  variant = "outline",
  narrow = false,
  className = "",
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; narrow?: boolean }) {
  const classes = ["button", `button--${variant}`, narrow ? "button--narrow" : "", className]
    .filter(Boolean)
    .join(" ");
  return <button type={type} className={classes} {...rest} />;
}
