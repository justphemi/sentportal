"use client";

import { Button } from "../../components/button";
import styles from "../../components/import-steps.module.css";
import { ProblemText } from "../../components/problem-text";
import { LayoutStep } from "./import/layout-step";
import { ResultsReviewStep } from "./import/results-review-step";
import type { ResultImport } from "./import/use-result-import";

// the upload button and, once a file is chosen, the steps of the upload
export function ResultSheetUpload({ upload, canUpload }: { readonly upload: ResultImport; readonly canUpload: boolean }) {
  const { step } = upload;
  return (
    <>
      <ProblemText message={upload.problem} />
      {step.name === "idle" && (
        <div>
          <Button kind="main" disabled={!canUpload} isBusy={upload.isBusy} busyText="Reading the file" onClick={() => void upload.chooseFile()}>
            Upload result sheet
          </Button>
        </div>
      )}
      {step.name === "layout" && (
        <LayoutStep key={`${step.opened.fileName}-${step.version}`} opened={step.opened} layout={step.layout} version={step.version} upload={upload} />
      )}
      {step.name === "review" && (
        <ResultsReviewStep key={step.preview.previewId} opened={step.opened} layout={step.layout} preview={step.preview} upload={upload} />
      )}
      {step.name === "saved" && (
        <div className={styles.step}>
          <p>
            Saved: {step.counts.added} added, {step.counts.changed} changed.
          </p>
          <div>
            <Button onClick={upload.close}>Done</Button>
          </div>
        </div>
      )}
    </>
  );
}
