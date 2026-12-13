"use client";

import Link from "next/link";
import type { TranscriptRow } from "../../../electron/bridge/bridge-types";
import tableStyles from "../../components/data-table.module.css";
import { formatDateTime } from "../../format/format-date";
import { statusLabels } from "./status-labels";

// transcripts newest first, each opening its own page
export function TranscriptsTable({
  rows,
  showsStudent,
  empty,
}: {
  readonly rows: readonly TranscriptRow[];
  readonly showsStudent: boolean;
  readonly empty: string;
}) {
  if (rows.length === 0) {
    return <p className={tableStyles.empty}>{empty}</p>;
  }
  return (
    <div className={tableStyles.wrapper}>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th>Serial</th>
            {showsStudent && <th>Student</th>}
            {showsStudent && <th>Class</th>}
            <th>Status</th>
            <th>Made</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.transcriptId}>
              <td>
                <Link href={`/transcript/?id=${row.transcriptId}`}>{row.serial}</Link>
              </td>
              {showsStudent && (
                <td>
                  {row.regNumber}
                  <div className={tableStyles.muted}>{row.name}</div>
                </td>
              )}
              {showsStudent && <td>{row.classLabel}</td>}
              <td>{statusLabels[row.status]}</td>
              <td>
                {formatDateTime(row.madeAt)}
                <div className={tableStyles.muted}>by {row.madeByName}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
