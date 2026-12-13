"use client";

import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { useDepartmentAdmin } from "../../features/admin/use-department-admin";
import { AddClassForm } from "../../features/classes/add-class-form";
import { ClassesTable } from "../../features/classes/classes-table";
import { CurrentSessionPanel } from "../../features/classes/current-session-panel";

// the hod's classes: the current session, each class's level and advisor
function ClassesContent() {
  const admin = useDepartmentAdmin();
  return (
    <>
      <ProblemText message={admin.problem} />
      <section>
        <h2>Current session</h2>
        <CurrentSessionPanel admin={admin} />
      </section>
      <section>
        <h2>Classes</h2>
        <AddClassForm admin={admin} />
        <ClassesTable admin={admin} />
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
