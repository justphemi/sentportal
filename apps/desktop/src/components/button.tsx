import type { ButtonHTMLAttributes } from "react";
import styles from "./button.module.css";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  // main: the one green action on a screen. plain: everything else.
  // quiet: a small action that looks like a link.
  readonly kind?: "main" | "plain" | "quiet";
  // shows this text instead of the label while something is happening
  readonly busyText?: string;
  readonly isBusy?: boolean;
};

// the app's only button
export function Button({ kind = "plain", busyText, isBusy = false, children, disabled, type = "button", ...rest }: ButtonProps) {
  const kindStyle = kind === "main" ? styles.main : kind === "quiet" ? styles.quiet : "";
  return (
    <button {...rest} type={type} disabled={disabled === true || isBusy} className={`${styles.button} ${kindStyle}`}>
      {isBusy && busyText ? busyText : children}
    </button>
  );
}
