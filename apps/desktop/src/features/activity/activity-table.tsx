"use client";

import type { ActivityView } from "../../../electron/bridge/bridge-types";
import tableStyles from "../../components/data-table.module.css";
import { formatDateTime } from "../../format/format-date";

// what happened in the app, newest first
export function ActivityTable({ entries }: { readonly entries: ActivityView["entries"] }) {
  if (entries.length === 0) {
    return <p className={tableStyles.empty}>Nothing in this range.</p>;
  }
  return (
    <div className={tableStyles.wrapper}>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th>When</th>
            <th>Who</th>
            <th>Computer</th>
            <th>What</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id}>
              <td>{formatDateTime(entry.happenedAt)}</td>
              <td>{entry.who}</td>
              <td>{entry.computer || "-"}</td>
              <td>
                {entry.action}
                {entry.details.map((detail) => (
                  <div key={detail.label} className={tableStyles.muted}>
                    {detail.label}: {detail.value}
                  </div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
