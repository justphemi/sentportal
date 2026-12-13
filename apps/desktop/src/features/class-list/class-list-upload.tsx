"use client";

import { Button } from "../../components/button";
import { ProblemText } from "../../components/problem-text";
import { ColumnStep } from "./import/column-step";
import styles from "../../components/import-steps.module.css";
import { ReviewStep } from "./import/review-step";
import type { ClassListImport } from "./import/use-class-list-import";

// the upload button and, once a file is chosen, the steps of the upload
export function ClassListUpload({ upload }: { readonly upload: ClassListImport }) {
  const { step } = upload;
  return (
    <>
      <ProblemText message={upload.problem} />
      {step.name === "idle" && (
        <div>
          <Button kind="main" isBusy={upload.isBusy} busyText="Reading the file" onClick={() => void upload.chooseFile()}>
            Upload class list
          </Button>
        </div>
      )}
      {step.name === "columns" && <ColumnStep key={step.opened.fileName} opened={step.opened} upload={upload} />}
      {step.name === "review" && <ReviewStep key={step.preview.previewId} opened={step.opened} preview={step.preview} upload={upload} />}
      {step.name === "saved" && (
        <div className={styles.step}>
          <p>
            Saved: {step.counts.added} added, {step.counts.changed} changed, {step.counts.removed} removed.
          </p>
          <div>
            <Button onClick={upload.close}>Done</Button>
          </div>
        </div>
      )}
    </>
  );
}
