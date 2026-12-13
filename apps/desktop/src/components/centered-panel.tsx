import type { ReactNode } from "react";
import styles from "./centered-panel.module.css";
import { Wordmark } from "./wordmark";

// the layout for screens before the app is ready: login, waiting, setup.
// just the name and the one thing to do, in the middle of the window.
export function CenteredPanel({ children, isWide = false }: { readonly children: ReactNode; readonly isWide?: boolean }) {
  return (
    <main className={styles.page}>
      <div className={`${styles.panel} ${isWide ? styles.wide : ""}`}>
        <Wordmark size="large" />
        {children}
      </div>
    </main>
  );
}
