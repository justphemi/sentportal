"use client";

import { standingLabel } from "@sentportal/shared";
import type { ClassRow } from "../../../electron/bridge/bridge-types";
import { ConfirmButton } from "../../components/confirm-button";
import styles from "../../components/data-table.module.css";
import { SelectField } from "../../components/select-field";
import type { DepartmentAdmin } from "../admin/use-department-admin";
import { advisorOptions, noAdvisor } from "./advisor-options";

// what the level column says for one class
function levelText(row: ClassRow, hasCurrentSession: boolean): string {
  if (!row.entrySession) return "Unreadable";
  if (!hasCurrentSession) return "Set the current session";
  return row.standing ? standingLabel(row.standing) : "-";
}

// classes with their level and advisor. the advisor is changed right in
// the table. the five classes in session are made by the app and always
// there, so only other classes can be removed (removing asks first).
export function ClassesTable({
  admin,
  rows,
  empty,
}: {
  readonly admin: DepartmentAdmin;
  readonly rows: readonly ClassRow[];
  readonly empty: string;
}) {
  const { overview, advisors } = admin;
  if (!overview || !advisors) {
    return null;
  }
  if (rows.length === 0) {
    return <p className={styles.empty}>{empty}</p>;
  }

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Set</th>
            <th>Level</th>
            <th>Advisor</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.entrySession ?? "Unreadable"}</td>
              <td>{levelText(row, overview.currentSession !== null)}</td>
              <td>
                <SelectField
                  label={`Advisor for the ${row.entrySession ?? "unreadable"} class`}
                  isLabelHidden
                  value={row.advisorId ?? noAdvisor}
                  options={advisorOptions(row, advisors, overview.classes)}
                  disabled={admin.busyWith !== null}
                  onChange={(advisorId) =>
                    void admin.run(`assign:${row.id}`, () =>
                      admin.bridge.classes.assignAdvisor(row.id, advisorId === noAdvisor ? null : advisorId),
                    )
                  }
                />
              </td>
              <td>
                <div className={styles.actions}>
                  {row.standing?.kind !== "level" && (
                  <ConfirmButton
                    label="Remove"
                    confirmLabel="Yes, remove"
                    isBusy={admin.busyWith === `remove:${row.id}`}
                    onConfirm={() => void admin.run(`remove:${row.id}`, () => admin.bridge.classes.remove(row.id))}
                  />
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
