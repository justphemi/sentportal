"use client";

import type { StudentRow } from "../../../electron/bridge/bridge-types";
import styles from "../../components/data-table.module.css";

// a class's saved students
export function StudentsTable({ students }: { readonly students: readonly StudentRow[] }) {
  if (students.length === 0) {
    return <p className={styles.empty}>No students yet. Upload the class list to add them.</p>;
  }
  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Reg number</th>
            <th>Name</th>
            <th>Email</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student.id}>
              <td>{student.regNumber}</td>
              <td>{student.name}</td>
              <td>{student.email ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
