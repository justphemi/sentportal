"use client";

import type { ClassesOverview } from "../../../electron/bridge/bridge-types";
import { Button } from "../../components/button";
import styles from "./current-session-panel.module.css";

// spells out exactly what advancing will do before the hod agrees to it,
// because it changes every class's level at once
export function AdvanceSessionConfirm({
  overview,
  isBusy,
  onConfirm,
  onCancel,
}: {
  readonly overview: ClassesOverview;
  readonly isBusy: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  const { currentSession, nextSession, classes } = overview;
  if (!currentSession || !nextSession) {
    return null;
  }
  const graduating = classes.filter((row) => row.standing?.kind === "level" && row.standing.level === 500);
  const newClassExists = classes.some((row) => row.entrySession === nextSession);

  return (
    <div className={styles.confirm}>
      <ul className={styles.consequences}>
        <li>
          The current session changes from {currentSession} to {nextSession}.
        </li>
        <li>Every class moves up one level.</li>
        {graduating.map((row) => (
          <li key={row.id}>The {row.entrySession} class graduates.</li>
        ))}
        <li>
          {newClassExists
            ? `The ${nextSession} class, already added, becomes 100 level.`
            : `A new 100 level class, ${nextSession}, is added.`}
        </li>
      </ul>
      <div className={styles.buttons}>
        <Button kind="main" onClick={onConfirm} isBusy={isBusy} busyText="Advancing">
          Yes, advance to {nextSession}
        </Button>
        <Button kind="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
