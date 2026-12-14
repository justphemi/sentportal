"use client";

import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { useDepartmentAdmin } from "../../features/admin/use-department-admin";
import { AddAdvisorForm } from "../../features/advisors/add-advisor-form";
import { AdvisorsTable } from "../../features/advisors/advisors-table";

// the hod's class advisors. classes are given to advisors on the classes page.
function AdvisorsContent() {
  const admin = useDepartmentAdmin();
  return (
    <>
      <h1>Advisors</h1>
      <ProblemText message={admin.problem} />
      <section>
        <h2>Advisors</h2>
        <AddAdvisorForm admin={admin} />
        <AdvisorsTable admin={admin} />
      </section>
    </>
  );
}

export default function AdvisorsPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          {state.account.role === "hod" ? <AdvisorsContent /> : <p>Only the HOD can see this.</p>}
        </AppShell>
      )}
    </ScreenGate>
  );
}
