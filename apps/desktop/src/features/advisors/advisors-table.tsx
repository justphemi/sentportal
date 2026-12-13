"use client";

import { useState } from "react";
import { Button } from "../../components/button";
import { ConfirmButton } from "../../components/confirm-button";
import styles from "../../components/data-table.module.css";
import type { DepartmentAdmin } from "../admin/use-department-admin";
import { EditAdvisorRow } from "./edit-advisor-row";

// every class advisor, with their class and whether they can log in.
// deactivating logs them out everywhere at once, so it asks first.
export function AdvisorsTable({ admin }: { readonly admin: DepartmentAdmin }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const { overview, advisors } = admin;
  if (!overview || !advisors) {
    return null;
  }
  if (advisors.length === 0) {
    return <p className={styles.empty}>No advisors yet.</p>;
  }

  const entrySessionOf = new Map(overview.classes.map((row) => [row.id, row.entrySession]));

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Advisor</th>
            <th>Class</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {advisors.map((advisor) =>
            advisor.id === editingId ? (
              <EditAdvisorRow key={advisor.id} admin={admin} advisor={advisor} onDone={() => setEditingId(null)} />
            ) : (
              <tr key={advisor.id}>
                <td>
                  {advisor.name}
                  <div className={styles.muted}>{advisor.email}</div>
                </td>
                <td>{advisor.cohortId ? (entrySessionOf.get(advisor.cohortId) ?? "Unreadable") : "-"}</td>
                <td>{advisor.isActive ? "Active" : "Deactivated"}</td>
                <td>
                  <div className={styles.actions}>
                    <Button onClick={() => setEditingId(advisor.id)} disabled={admin.busyWith !== null}>
                      Edit
                    </Button>
                    {advisor.isActive ? (
                      <ConfirmButton
                        label="Deactivate"
                        confirmLabel="Yes, deactivate"
                        isBusy={admin.busyWith === `active:${advisor.id}`}
                        onConfirm={() =>
                          void admin.run(`active:${advisor.id}`, () => admin.bridge.advisors.setActive(advisor.id, false))
                        }
                      />
                    ) : (
                      <Button
                        isBusy={admin.busyWith === `active:${advisor.id}`}
                        busyText="Reactivating"
                        onClick={() => void admin.run(`active:${advisor.id}`, () => admin.bridge.advisors.setActive(advisor.id, true))}
                      >
                        Reactivate
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
