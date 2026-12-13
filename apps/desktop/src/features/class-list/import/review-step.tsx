"use client";

import { useState } from "react";
import type { ClassListPreview, OpenedClassList } from "../../../../electron/bridge/bridge-types";
import { Button } from "../../../components/button";
import { CheckBox } from "../../../components/check-box";
import tableStyles from "../../../components/data-table.module.css";
import { TextArea } from "../../../components/text-area";
import { TickAll } from "../../../components/tick-all";
import { describeProblem } from "./describe-problem";
import styles from "../../../components/import-steps.module.css";
import type { ClassListImport } from "./use-class-list-import";

// what the uploaded list would change, line by line. new and changed
// students start ticked; missing students are only removed if ticked.
// one reason covers everything saved.
export function ReviewStep({
  opened,
  preview,
  upload,
}: {
  readonly opened: OpenedClassList;
  readonly preview: ClassListPreview;
  readonly upload: ClassListImport;
}) {
  const newAndChanged = [...preview.added.map((line) => line.key), ...preview.changed.map((line) => line.key)];
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set(newAndChanged));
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

  const nothingToDo = preview.added.length + preview.changed.length + preview.missing.length === 0;

  return (
    <div className={styles.step}>
      <p>
        {opened.fileName}: {preview.added.length} new, {preview.changed.length} changed, {preview.missing.length} not in the
        file, {preview.unchanged} unchanged.
      </p>

      {preview.problems.length > 0 && (
        <div className={styles.part}>
          <h3>Rows that need attention</h3>
          <ul className={styles.problems}>
            {preview.problems.map((problem) => (
              <li key={`${problem.row}-${problem.kind}`}>{describeProblem(problem)}</li>
            ))}
          </ul>
        </div>
      )}

      {preview.added.length > 0 && (
        <div className={styles.part}>
          <h3>New students</h3>
          <div className={tableStyles.wrapper}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th><TickAll label="Tick all new students" keys={preview.added.map((line) => line.key)} ticked={ticked} onChange={tick} /></th>
                  <th>Row</th>
                  <th>Reg number</th>
                  <th>Name</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {preview.added.map((line) => (
                  <tr key={line.key}>
                    <td><CheckBox label={`Add ${line.regNumber}`} isLabelHidden checked={ticked.has(line.key)} onChange={(on) => tick([line.key], on)} /></td>
                    <td>{line.row}</td>
                    <td>{line.regNumber}</td>
                    <td>{line.name}</td>
                    <td>{line.email ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {preview.changed.length > 0 && (
        <div className={styles.part}>
          <h3>Changed students</h3>
          <div className={tableStyles.wrapper}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th><TickAll label="Tick all changed students" keys={preview.changed.map((line) => line.key)} ticked={ticked} onChange={tick} /></th>
                  <th>Reg number</th>
                  <th>Name</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {preview.changed.map((line) => (
                  <tr key={line.key}>
                    <td><CheckBox label={`Change ${line.regNumber}`} isLabelHidden checked={ticked.has(line.key)} onChange={(on) => tick([line.key], on)} /></td>
                    <td>{line.regNumber}</td>
                    <td>
                      {line.name ? (
                        <>
                          {line.name.to}
                          <div className={tableStyles.muted}>Was {line.name.from}</div>
                        </>
                      ) : (
                        <span className={tableStyles.muted}>Same</span>
                      )}
                    </td>
                    <td>
                      {line.email ? (
                        <>
                          {line.email.to ?? "None"}
                          <div className={tableStyles.muted}>Was {line.email.from ?? "none"}</div>
                        </>
                      ) : (
                        <span className={tableStyles.muted}>Same</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {preview.missing.length > 0 && (
        <div className={styles.part}>
          <h3>Saved, but not in this file</h3>
          <p>Tick a student only if they should be removed from the class.</p>
          <div className={tableStyles.wrapper}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th><TickAll label="Tick all students not in the file" keys={preview.missing.map((line) => line.key)} ticked={ticked} onChange={tick} /></th>
                  <th>Reg number</th>
                  <th>Name</th>
                </tr>
              </thead>
              <tbody>
                {preview.missing.map((line) => (
                  <tr key={line.key}>
                    <td><CheckBox label={`Remove ${line.regNumber}`} isLabelHidden checked={ticked.has(line.key)} onChange={(on) => tick([line.key], on)} /></td>
                    <td>{line.regNumber}</td>
                    <td>{line.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {nothingToDo ? (
        <div className={styles.buttons}>
          <p>The saved list already matches this file.</p>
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
            {newAndChanged.length > 0 && (
              <Button isBusy={upload.isBusy} busyText="Saving" onClick={() => save(newAndChanged)}>
                Apply all new and changed
              </Button>
            )}
            <Button kind="quiet" onClick={() => upload.backToColumns(opened)}>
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
