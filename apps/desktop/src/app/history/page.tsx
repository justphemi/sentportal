"use client";

import type { Account } from "@sentportal/shared";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { ClassPicker } from "../../features/class-choice/class-picker";
import { useClassChoice } from "../../features/class-choice/use-class-choice";
import { HistoryTable } from "../../features/history/history-table";
import { useClassHistory } from "../../features/history/use-class-history";

// every change to a class's list and results: who, when, what and why
function HistoryContent({ account }: { readonly account: Account }) {
  const choice = useClassChoice(account.role);
  const cohortId = choice.chosen?.id ?? null;
  const history = useClassHistory(cohortId);

  if (choice.problem) {
    return <ProblemText message={choice.problem} />;
  }
  if (!choice.classes) {
    return null;
  }
  if (choice.classes.length === 0) {
    return <p>{account.role === "hod" ? "Add a class on the Classes page first." : "You haven't been given a class yet. Ask the HOD."}</p>;
  }
  return (
    <section>
      <h1>History</h1>
      {account.role === "hod" ? (
        <ClassPicker classes={choice.classes} chosenId={cohortId} onChoose={choice.setChosenId} disabled={false} />
      ) : (
        <p>Class of {choice.chosen?.entrySession ?? "Unreadable"}</p>
      )}
      <ProblemText message={history.problem} />
      {history.lines && <HistoryTable lines={history.lines} showsAbout />}
    </section>
  );
}

export default function HistoryPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <HistoryContent account={state.account} />
        </AppShell>
      )}
    </ScreenGate>
  );
}
