"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../../components/button";
import { TextField } from "../../components/text-field";
import rowStyles from "../../components/form-row.module.css";
import type { DepartmentAdmin } from "../admin/use-department-admin";

// sets the current session, the first time or to correct a mistake. the
// five classes in that session are then made by the app; correcting
// removes no class, it only changes which level each one is shown at.
export function SessionForm({
  admin,
  startingValue,
  onDone,
}: {
  readonly admin: DepartmentAdmin;
  readonly startingValue: string;
  // given when correcting, so the form can be closed without saving
  readonly onDone?: () => void;
}) {
  const [session, setSession] = useState(startingValue);
  const version = admin.overview?.sessionVersion ?? 0;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await admin.run("set-session", () => admin.bridge.classes.setCurrentSession(session, version));
    if (saved) {
      onDone?.();
    }
  };

  return (
    <form className={rowStyles.row} onSubmit={save} noValidate>
      <TextField label="Current session" placeholder="2025/2026" value={session} onChange={setSession} autoFocus />
      <Button type="submit" kind="main" isBusy={admin.busyWith === "set-session"} busyText="Saving">
        Save
      </Button>
      {!onDone && <p className="muted">Suggested from today's date. Change it if the department is in a different session.</p>}
      {onDone && (
        <Button kind="quiet" onClick={onDone}>
          Cancel
        </Button>
      )}
    </form>
  );
}
