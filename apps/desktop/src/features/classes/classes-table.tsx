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

// every class with its level and advisor. the advisor is changed right in
// the table; removing a class asks first.
export function ClassesTable({ admin }: { readonly admin: DepartmentAdmin }) {
  const { overview, advisors } = admin;
  if (!overview || !advisors) {
    return null;
  }
  if (overview.classes.length === 0) {
    return <p className={styles.empty}>No classes yet.</p>;
  }

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Entry session</th>
            <th>Level</th>
            <th>Advisor</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {overview.classes.map((row) => (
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
                  <ConfirmButton
                    label="Remove"
                    confirmLabel="Yes, remove"
                    isBusy={admin.busyWith === `remove:${row.id}`}
                    onConfirm={() => void admin.run(`remove:${row.id}`, () => admin.bridge.classes.remove(row.id))}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
