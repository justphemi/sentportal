"use client";

import type { ClassRow } from "../../../electron/bridge/bridge-types";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { useDepartmentAdmin } from "../../features/admin/use-department-admin";
import { AddClassForm } from "../../features/classes/add-class-form";
import { ClassesTable } from "../../features/classes/classes-table";
import { CurrentSessionPanel } from "../../features/classes/current-session-panel";

// the hod's classes: the current session, the five classes studying in it
// (made by the app, 100 level first), then any older classes
function ClassesContent() {
  const admin = useDepartmentAdmin();
  const classes = admin.overview?.classes ?? [];
  const levelOf = (row: ClassRow) => (row.standing?.kind === "level" ? row.standing.level : 0);
  const inSession = classes.filter((row) => row.standing?.kind === "level").sort((a, b) => levelOf(a) - levelOf(b));
  const others = classes.filter((row) => row.standing?.kind !== "level");

  return (
    <>
      <h1>Classes</h1>
      <ProblemText message={admin.problem} />
      <section>
        <h2>Current session</h2>
        <CurrentSessionPanel admin={admin} />
      </section>
      {admin.overview?.currentSession && (
        <section>
          <h2>Sets in session now</h2>
          <p className="muted">
            Each set is named by the session it entered. These are the five sets studying in {admin.overview.currentSession}, from 100 to 500 level. They
            are added by themselves, and every set moves up a level when you advance the session.
          </p>
          <ClassesTable admin={admin} rows={inSession} empty="" />
        </section>
      )}
      <section>
        <h2>Graduated sets</h2>
        <p className="muted">Sets past 500 level. Add an older set if its students still need transcripts.</p>
        <ClassesTable admin={admin} rows={others} empty="No graduated sets yet." />
        <AddClassForm admin={admin} />
      </section>
    </>
  );
}

export default function ClassesPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          {state.account.role === "hod" ? <ClassesContent /> : <p>Only the HOD can see this.</p>}
        </AppShell>
      )}
    </ScreenGate>
  );
}
