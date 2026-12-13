"use client";

import { useState } from "react";
import type { LayoutChoice, OpenedResultSheet, ResultsPreview } from "../../../../electron/bridge/bridge-types";
import { Button } from "../../../components/button";
import { CheckBox } from "../../../components/check-box";
import tableStyles from "../../../components/data-table.module.css";
import styles from "../../../components/import-steps.module.css";
import { TextArea } from "../../../components/text-area";
import { TickAll } from "../../../components/tick-all";
import { describeResultProblem } from "./describe-result-problem";
import type { ResultImport } from "./use-result-import";

// what the uploaded sheet would add or change, student by student. every
// line starts ticked; one reason covers everything saved.
export function ResultsReviewStep({
  opened,
  layout,
  preview,
  upload,
}: {
  readonly opened: OpenedResultSheet;
  readonly layout: LayoutChoice;
  readonly preview: ResultsPreview;
  readonly upload: ResultImport;
}) {
  const allKeys = [...preview.added.map((line) => line.key), ...preview.changed.map((line) => line.key)];
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set(allKeys));
  const [reason, setReason] = useState("");
  const [needsReason, setNeedsReason] = useState(false);

  const tick = (keys: readonly string[], on: boolean) =>
    setTicked((current) => {
      const next = new Set(current);
      keys.forEach((key) => (on ? next.add(key) : next.delete(key)));
      return next;
    });

  const save = (keys: readonly string[]) => {
    if (reason.trim() === "") {
      setNeedsReason(true);
      return;
    }
    void upload.save(preview.previewId, keys, reason);
  };

  return (
    <div className={styles.step}>
      <p>
        {opened.fileName}: {preview.added.length} new, {preview.changed.length} changed, {preview.unchanged} unchanged.
        {preview.notInFile > 0 && ` ${preview.notInFile} students with saved results aren't on this sheet; theirs are left as they are.`}
      </p>
      <p>Courses read: {preview.courseCodes.join(", ")}.</p>
      {preview.untitledCourses.length > 0 && (
        <p>
          {preview.untitledCourses.join(", ")} {preview.untitledCourses.length === 1 ? "has" : "have"} no title for this session yet. Add titles on
          the Courses page before making transcripts.
        </p>
      )}

      {preview.problems.length > 0 && (
        <div className={styles.part}>
          <h3>Rows that need attention</h3>
          <ul className={styles.problems}>
            {preview.problems.map((problem) => (
              <li key={`${problem.row}-${problem.kind}`}>{describeResultProblem(problem)}</li>
            ))}
          </ul>
        </div>
      )}

      {preview.namesDiffer.length > 0 && (
        <div className={styles.part}>
          <h3>Names that differ from the class list</h3>
          <p>The results are saved under the class list&apos;s name. Check that the reg number column is right.</p>
          <ul className={styles.problems}>
            {preview.namesDiffer.map((line) => (
              <li key={line.regNumber}>
                Row {line.row}: {line.regNumber} is {line.onSheet} on the sheet and {line.onClassList} on the class list.
              </li>
            ))}
          </ul>
        </div>
      )}

      {preview.added.length > 0 && (
        <div className={styles.part}>
          <h3>New results</h3>
          <div className={tableStyles.wrapper}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th><TickAll label="Tick all new results" keys={preview.added.map((line) => line.key)} ticked={ticked} onChange={tick} /></th>
                  <th>Row</th>
                  <th>Reg number</th>
                  <th>Name</th>
                  <th>Courses</th>
                  <th>GPA</th>
                  <th>CGPA</th>
                </tr>
              </thead>
              <tbody>
                {preview.added.map((line) => (
                  <tr key={line.key}>
                    <td><CheckBox label={`Add results for ${line.regNumber}`} isLabelHidden checked={ticked.has(line.key)} onChange={(on) => tick([line.key], on)} /></td>
                    <td>{line.row}</td>
                    <td>{line.regNumber}</td>
                    <td>{line.name}</td>
                    <td>{line.courses}</td>
                    <td>{line.gpa ?? "-"}</td>
                    <td>{line.cgpa ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {preview.changed.length > 0 && (
        <div className={styles.part}>
          <h3>Changed results</h3>
          <div className={tableStyles.wrapper}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th><TickAll label="Tick all changed results" keys={preview.changed.map((line) => line.key)} ticked={ticked} onChange={tick} /></th>
                  <th>Reg number</th>
                  <th>Name</th>
                  <th>Changes</th>
                </tr>
              </thead>
              <tbody>
                {preview.changed.map((line) => (
                  <tr key={line.key}>
                    <td><CheckBox label={`Change results for ${line.regNumber}`} isLabelHidden checked={ticked.has(line.key)} onChange={(on) => tick([line.key], on)} /></td>
                    <td>{line.regNumber}</td>
                    <td>{line.name}</td>
                    <td>
                      {line.differences.map((difference) => (
                        <div key={difference.what}>
                          {difference.what}: {difference.to ?? "none"} <span className={tableStyles.muted}>was {difference.from ?? "none"}</span>
                        </div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {allKeys.length === 0 ? (
        <div className={styles.buttons}>
          <p>The saved results already match this sheet.</p>
          <Button onClick={upload.close}>Close</Button>
        </div>
      ) : (
        <>
          <div className={styles.reason}>
            <TextArea label="Reason for these changes" value={reason} onChange={(value) => { setReason(value); setNeedsReason(false); }} maxLength={500} />
            {needsReason && <p>Write why you are making these changes.</p>}
          </div>
          <div className={styles.buttons}>
            <Button kind="main" isBusy={upload.isBusy} busyText="Saving" disabled={ticked.size === 0} onClick={() => save([...ticked])}>
              Save ticked ({ticked.size})
            </Button>
            <Button isBusy={upload.isBusy} busyText="Saving" onClick={() => save(allKeys)}>
              Apply all
            </Button>
            <Button kind="quiet" onClick={() => upload.backToLayout(opened, layout)}>
              Change columns
            </Button>
            <Button kind="quiet" onClick={upload.close}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
