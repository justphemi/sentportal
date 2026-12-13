"use client";

import type { Account } from "@sentportal/shared";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { ClassPicker } from "../../features/class-choice/class-picker";
import { ClassListUpload } from "../../features/class-list/class-list-upload";
import { useClassListImport } from "../../features/class-list/import/use-class-list-import";
import { StudentsTable } from "../../features/class-list/students-table";
import { useClassChoice } from "../../features/class-choice/use-class-choice";
import { useStudents } from "../../features/class-list/use-students";

// a class's students, and uploading its class list
function ClassListContent({ account }: { readonly account: Account }) {
  const choice = useClassChoice(account.role);
  const cohortId = choice.chosen?.id ?? null;
  const students = useStudents(cohortId);
  const upload = useClassListImport(cohortId, () => void students.reload());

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
      {account.role === "hod" ? (
        <ClassPicker
          classes={choice.classes}
          chosenId={cohortId}
          onChoose={choice.setChosenId}
          disabled={upload.step.name !== "idle" && upload.step.name !== "saved"}
        />
      ) : (
        <h1>Class of {choice.chosen?.entrySession ?? "Unreadable"}</h1>
      )}
      <ClassListUpload upload={upload} />
      <ProblemText message={students.problem} />
      {students.students && (
        <>
          <h2>Students ({students.students.length})</h2>
          <StudentsTable students={students.students} />
        </>
      )}
    </section>
  );
}

export default function ClassListPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <ClassListContent account={state.account} />
        </AppShell>
      )}
    </ScreenGate>
  );
}
