import styles from "./wordmark.module.css";

// the app's name. the futo and department logos will sit beside it once
// we have the files.
export function Wordmark({ size = "small" }: { readonly size?: "small" | "large" }) {
  return <span className={`${styles.wordmark} ${size === "large" ? styles.large : styles.small}`}>SENTPORTAL</span>;
}
