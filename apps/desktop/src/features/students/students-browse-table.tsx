"use client";

import Link from "next/link";
import { semesterLabels } from "@sentportal/shared";
import tableStyles from "../../components/data-table.module.css";
import type { FilteredStudent } from "./filter-students";

// at most this many rows are drawn; the count and the export still cover all
const mostRowsShown = 500;

// the students that passed the filter. the cgpa is from the latest
// semester that counted.
export function StudentsBrowseTable({ filtered }: { readonly filtered: readonly FilteredStudent[] }) {
  if (filtered.length === 0) {
    return <p className={tableStyles.empty}>No students match these filters.</p>;
  }
  return (
    <>
      <div className={tableStyles.wrapper}>
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th>Reg number</th>
              <th>Name</th>
              <th>Class</th>
              <th>Standing</th>
              <th>CGPA</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, mostRowsShown).map(({ student, semesters }) => {
              const latest = [...semesters].reverse().find((semester) => semester.cgpa !== null);
              return (
                <tr key={student.studentId}>
                  <td>
                    <Link href={`/student/?class=${student.cohortId}&id=${student.studentId}`}>{student.regNumber}</Link>
                  </td>
                  <td>{student.name}</td>
                  <td>{student.entrySession}</td>
                  <td>{student.standing || "-"}</td>
                  <td>
                    {latest ? (
                      <>
                        {latest.cgpa}
                        <div className={tableStyles.muted}>
                          {latest.session}, {semesterLabels[latest.semester].toLowerCase()}
                        </div>
                      </>
                    ) : (
                      "-"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {filtered.length > mostRowsShown && (
        <p className="muted">
          Showing the first {mostRowsShown}. Narrow the filters, or export to see them all.
        </p>
      )}
    </>
  );
}
