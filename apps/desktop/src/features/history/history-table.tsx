"use client";

import type { HistoryLine } from "../../../electron/bridge/bridge-types";
import tableStyles from "../../components/data-table.module.css";
import { formatDateTime } from "../../format/format-date";

// changes newest first: when, who, what changed and why. showsAbout adds
// who or what each change was about, for lists that cover many students.
export function HistoryTable({ lines, showsAbout }: { readonly lines: readonly HistoryLine[]; readonly showsAbout: boolean }) {
  if (lines.length === 0) {
    return <p className={tableStyles.empty}>No changes yet.</p>;
  }
  return (
    <div className={tableStyles.wrapper}>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th>When</th>
            <th>Who</th>
            {showsAbout && <th>About</th>}
            <th>Change</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.auditId}>
              <td>{formatDateTime(line.happenedAt)}</td>
              <td>{line.byName}</td>
              {showsAbout && <td>{line.about || "-"}</td>}
              <td>
                {line.what}, {line.source === "upload" ? "from an upload" : "by hand"}
                {line.changes.map((change) => (
                  <div key={change.what}>
                    {change.what}: {change.to ?? "none"} <span className={tableStyles.muted}>was {change.from ?? "none"}</span>
                  </div>
                ))}
              </td>
              <td>{line.reason || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
