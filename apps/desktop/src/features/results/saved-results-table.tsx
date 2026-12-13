"use client";

import type { SavedResults } from "../../../electron/bridge/bridge-types";
import tableStyles from "../../components/data-table.module.css";

// every student's saved grades for the semester, one column per course,
// exactly as the sheet had them
export function SavedResultsTable({ results }: { readonly results: SavedResults }) {
  if (results.rows.length === 0) {
    return <p className={tableStyles.empty}>No results saved for this semester yet.</p>;
  }
  return (
    <div className={tableStyles.wrapper}>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th>Reg number</th>
            <th>Name</th>
            {results.courseCodes.map((code) => (
              <th key={code}>{code}</th>
            ))}
            <th>Previous GPA</th>
            <th>GPA</th>
            <th>CGPA</th>
          </tr>
        </thead>
        <tbody>
          {results.rows.map((row) => (
            <tr key={row.regNumber}>
              <td>{row.regNumber}</td>
              <td>{row.name}</td>
              {row.grades.map((grade, index) => (
                <td key={results.courseCodes[index]}>{grade ?? "-"}</td>
              ))}
              <td>{row.previousGpa ?? "-"}</td>
              <td>{row.gpa ?? "-"}</td>
              <td>{row.cgpa ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
