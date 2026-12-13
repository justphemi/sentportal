"use client";

import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { CoursesTable } from "../../features/courses/courses-table";
import { useCourseList } from "../../features/courses/use-course-list";
import { HistoryTable } from "../../features/history/history-table";

// course codes and their titles over the years, and who changed them
function CoursesContent() {
  const { list, problem, reload } = useCourseList();
  return (
    <section>
      <h1>Courses</h1>
      <ProblemText message={problem} />
      {list && (
        <>
          <p>{list.courses.filter((course) => course.currentTitle === null).length} of {list.courses.length} courses have no title for this session.</p>
          <CoursesTable list={list} onSaved={() => void reload()} />
          <h2>History</h2>
          <HistoryTable lines={list.history} showsAbout />
        </>
      )}
    </section>
  );
}

export default function CoursesPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <CoursesContent />
        </AppShell>
      )}
    </ScreenGate>
  );
}
