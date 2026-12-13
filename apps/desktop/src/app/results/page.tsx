"use client";

import { semesterLabels, type Account } from "@sentportal/shared";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { ClassPicker } from "../../features/class-choice/class-picker";
import { useClassChoice } from "../../features/class-choice/use-class-choice";
import { useResultImport } from "../../features/results/import/use-result-import";
import { ResultSheetUpload } from "../../features/results/result-sheet-upload";
import { SavedResultsTable } from "../../features/results/saved-results-table";
import { SemesterPicker } from "../../features/results/semester-picker";
import { useSavedResults } from "../../features/results/use-saved-results";
import { useSemesterChoice } from "../../features/results/use-semester-choice";

// a class's results for one semester, and uploading its result sheet
function ResultsContent({ account }: { readonly account: Account }) {
  const classChoice = useClassChoice(account.role);
  const cohortId = classChoice.chosen?.id ?? null;
  const semesterChoice = useSemesterChoice(cohortId);
  const saved = useSavedResults(semesterChoice.choice);
  const upload = useResultImport(semesterChoice.choice, () => void saved.reload());
  const isImporting = upload.step.name !== "idle" && upload.step.name !== "saved";

  if (classChoice.problem) {
    return <ProblemText message={classChoice.problem} />;
  }
  if (!classChoice.classes) {
    return null;
  }
  if (classChoice.classes.length === 0) {
    return <p>{account.role === "hod" ? "Add a class on the Classes page first." : "You haven't been given a class yet. Ask the HOD."}</p>;
  }

  return (
    <section>
      {account.role === "hod" ? (
        <ClassPicker classes={classChoice.classes} chosenId={cohortId} onChoose={classChoice.setChosenId} disabled={isImporting} />
      ) : (
        <h1>Class of {classChoice.chosen?.entrySession ?? "Unreadable"}</h1>
      )}
      <ProblemText message={semesterChoice.problem} />
      {semesterChoice.sessions && semesterChoice.sessions.length === 0 && <p>This class hasn&apos;t started yet.</p>}
      {semesterChoice.sessions && semesterChoice.sessions.length > 0 && (
        <>
          <SemesterPicker
            sessions={semesterChoice.sessions}
            session={semesterChoice.session}
            semester={semesterChoice.semester}
            onSession={semesterChoice.setSession}
            onSemester={semesterChoice.setSemester}
            disabled={isImporting}
          />
          <ResultSheetUpload upload={upload} canUpload={semesterChoice.choice !== null} />
          <ProblemText message={saved.problem} />
          {saved.results && (
            <>
              <h2>
                {semesterChoice.session}, {semesterLabels[semesterChoice.semester].toLowerCase()} ({saved.results.rows.length})
              </h2>
              <SavedResultsTable results={saved.results} />
              {saved.results.rows.length > 0 && saved.results.withoutResults > 0 && (
                <p className="muted">
                  {saved.results.withoutResults === 1 ? "1 student" : `${saved.results.withoutResults} students`} on the class list
                  {saved.results.withoutResults === 1 ? " has" : " have"} no results for this semester.
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

export default function ResultsPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <ResultsContent account={state.account} />
        </AppShell>
      )}
    </ScreenGate>
  );
}
