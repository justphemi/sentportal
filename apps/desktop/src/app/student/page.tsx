"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { HistoryTable } from "../../features/history/history-table";
import { AddSemester } from "../../features/student/add-semester";
import { SemesterResults } from "../../features/student/semester-results";
import { StudentDetails } from "../../features/student/student-details";
import { useStudentPage } from "../../features/student/use-student-page";
import { TranscriptSection } from "../../features/transcripts/transcript-section";

// one student: details, every semester's results, edits by hand, their
// transcripts, and the history of every change to them. reached as /student/?class=...&id=...
function StudentContent() {
  const params = useSearchParams();
  const { page, problem, reload } = useStudentPage(params.get("class"), params.get("id"));
  const refresh = () => void reload();

  return (
    <section>
      <div>
        <Link href="/students/">All students</Link>
      </div>
      <ProblemText message={problem} />
      {page && (
        <>
          <h1>{page.record.name}</h1>
          <StudentDetails key={`${page.record.name}${page.record.email ?? ""}`} record={page.record} onSaved={refresh} />
          <h2>Results</h2>
          {page.record.semesters.length === 0 && <p className="muted">No results saved yet.</p>}
          {page.record.semesters.map((semester) => (
            <SemesterResults key={`${semester.recordId}-${page.history.length}`} record={page.record} semester={semester} onSaved={refresh} />
          ))}
          <AddSemester key={page.semestersWithout.length} page={page} onSaved={refresh} />
          <TranscriptSection key={`transcript-${page.history.length}`} record={page.record} />
          <h2>History</h2>
          <HistoryTable lines={page.history} showsAbout={false} />
        </>
      )}
    </section>
  );
}

export default function StudentPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <Suspense>
            <StudentContent />
          </Suspense>
        </AppShell>
      )}
    </ScreenGate>
  );
}
