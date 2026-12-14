"use client";

import { useState } from "react";
import { sessionForDate } from "@sentportal/shared";
import { Button } from "../../components/button";
import type { DepartmentAdmin } from "../admin/use-department-admin";
import { AdvanceSessionConfirm } from "./advance-session-confirm";
import styles from "./current-session-panel.module.css";
import { SessionForm } from "./session-form";

type Mode = "showing" | "correcting" | "confirming-advance";

// the department's current session, with advancing it and correcting it
export function CurrentSessionPanel({ admin }: { readonly admin: DepartmentAdmin }) {
  const [mode, setMode] = useState<Mode>("showing");
  const overview = admin.overview;
  if (!overview) {
    return null;
  }

  // nothing set yet: the only thing to do is set it
  if (!overview.currentSession) {
    return <SessionForm admin={admin} startingValue={sessionForDate(new Date())} />;
  }

  if (mode === "correcting") {
    return <SessionForm admin={admin} startingValue={overview.currentSession} onDone={() => setMode("showing")} />;
  }

  const advance = async () => {
    await admin.run("advance", () => admin.bridge.classes.advanceSession(overview.sessionVersion));
    setMode("showing");
  };

  return (
    <div className={styles.panel}>
      <p className={styles.session}>{overview.currentSession}</p>
      {mode === "confirming-advance" ? (
        <AdvanceSessionConfirm
          overview={overview}
          isBusy={admin.busyWith === "advance"}
          onConfirm={advance}
          onCancel={() => setMode("showing")}
        />
      ) : (
        <div className={styles.buttons}>
          <Button onClick={() => setMode("confirming-advance")}>Advance to {overview.nextSession}</Button>
          <Button kind="quiet" onClick={() => setMode("correcting")}>
            Correct
          </Button>
        </div>
      )}
    </div>
  );
}
