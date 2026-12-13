"use client";

import { mostActivityEntries } from "@sentportal/shared";
import { useState } from "react";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import rowStyles from "../../components/form-row.module.css";
import { ProblemText } from "../../components/problem-text";
import { SelectField } from "../../components/select-field";
import { TextField } from "../../components/text-field";
import { ActivityTable } from "../../features/activity/activity-table";
import { useActivity } from "../../features/activity/use-activity";

// a typed date, from the start of the day (or the end of it for "to")
function dayBoundary(typed: string, isEnd: boolean): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(typed)) return null;
  const day = new Date(`${typed}T${isEnd ? "23:59:59.999" : "00:00:00.000"}`);
  return Number.isNaN(day.getTime()) ? null : day.toISOString();
}

// everything done in the app, by whom and on which computer. only the hod
// sees this page; it isn't in the menu, and is reached from Home.
function ActivityContent() {
  const [accountId, setAccountId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { view, problem } = useActivity({ accountId: accountId || null, since: dayBoundary(from, false), until: dayBoundary(to, true) });

  return (
    <section>
      <h1>Activity</h1>
      <div className={rowStyles.row}>
        <SelectField
          label="Person"
          value={accountId}
          options={[{ value: "", label: "Everyone" }, ...(view?.people ?? []).map((person) => ({ value: person.accountId, label: person.name }))]}
          onChange={setAccountId}
        />
        <TextField label="From" type="date" value={from} onChange={setFrom} />
        <TextField label="To" type="date" value={to} onChange={setTo} />
      </div>
      <ProblemText message={problem} />
      {view && (
        <>
          {view.entries.length === mostActivityEntries && <p className="muted">Showing the latest {mostActivityEntries}. Choose dates to see earlier ones.</p>}
          <ActivityTable entries={view.entries} />
        </>
      )}
    </section>
  );
}

export default function ActivityPage() {
  return (
    <ScreenGate allow="ready">
      {(state) =>
        state.account.role === "hod" ? (
          <AppShell account={state.account}>
            <ActivityContent />
          </AppShell>
        ) : (
          <AppShell account={state.account}>
            <p>Only the HOD can see this page.</p>
          </AppShell>
        )
      }
    </ScreenGate>
  );
}
