"use client";

import { semesterLabels } from "@sentportal/shared";
import type { TranscriptView } from "../../../electron/bridge/bridge-types";
import tableStyles from "../../components/data-table.module.css";

// what the transcript shows, for reading before signing. it is the record
// as it was when the transcript was made.
export function TranscriptContents({ transcript }: { readonly transcript: TranscriptView }) {
  const { snapshot } = transcript;
  return (
    <>
      <h2>What it shows</h2>
      <p>
        {snapshot.name}, {snapshot.regNumber}, class of {snapshot.entrySession}
        {snapshot.standing ? `, ${snapshot.standing}` : ""}. Final CGPA {snapshot.finalCgpa ?? "-"}.
      </p>
      {snapshot.semesters.map((semester) => (
        <div key={`${semester.session}-${semester.semester}`} className={tableStyles.wrapper}>
          <h3>
            {semester.session}, {semesterLabels[semester.semester].toLowerCase()}, {semester.level} level
          </h3>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>Course</th>
                <th>Title</th>
                <th>Grade</th>
              </tr>
            </thead>
            <tbody>
              {semester.courses.map((course) => (
                <tr key={course.code}>
                  <td>{course.code}</td>
                  <td>{course.title ?? <span className={tableStyles.muted}>No title</span>}</td>
                  <td>{course.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Previous GPA {semester.previousGpa ?? "-"}, GPA {semester.gpa ?? "-"}, CGPA {semester.cgpa ?? "-"}
          </p>
        </div>
      ))}
    </>
  );
}
