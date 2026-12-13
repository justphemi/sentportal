"use client";

import Link from "next/link";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ClassSummary } from "../../features/home/class-summary";

// the first page once the app is ready. the hod's activity log is
// reached from here, not from the menu.
export default function HomePage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <section>
            <h1>{state.account.name}</h1>
            <ClassSummary role={state.account.role} />
            {state.account.role === "hod" && (
              <p>
                <Link href="/activity/">See what everyone has done in the app</Link>
              </p>
            )}
            {state.account.role === "advisor" && (
              <p className="muted">SENTPORTAL records what you do in the app, and the HOD can see it.</p>
            )}
          </section>
        </AppShell>
      )}
    </ScreenGate>
  );
}
