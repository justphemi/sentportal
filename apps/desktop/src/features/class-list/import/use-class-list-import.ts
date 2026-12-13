"use client";

import { useState } from "react";
import type { ClassListPreview, ColumnChoice, OpenedClassList, SavedCounts } from "../../../../electron/bridge/bridge-types";
import { useBridge } from "../../../bridge/use-bridge";
import { messageFor } from "../../../messages/failure-messages";

// the steps of uploading a class list
export type ImportStep =
  | { readonly name: "idle" }
  | { readonly name: "columns"; readonly opened: OpenedClassList }
  | { readonly name: "review"; readonly opened: OpenedClassList; readonly preview: ClassListPreview }
  | { readonly name: "saved"; readonly counts: SavedCounts };

// runs one class list upload from choosing the file to saving it
export function useClassListImport(cohortId: string | null, onSaved: () => void) {
  const bridge = useBridge();
  const [step, setStep] = useState<ImportStep>({ name: "idle" });
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // runs one bridge call with the busy flag and problem message handled
  const working = async <Value,>(call: () => Promise<{ ok: true; value: Value } | { ok: false; reason: string }>) => {
    setIsBusy(true);
    setProblem(null);
    const result = await call();
    setIsBusy(false);
    if (!result.ok) {
      setProblem(messageFor(result.reason));
      return null;
    }
    return result;
  };

  const chooseFile = async () => {
    const result = await working(() => bridge.classList.chooseFile());
    if (result?.value) {
      setStep({ name: "columns", opened: result.value });
    }
  };

  const showChanges = async (opened: OpenedClassList, columns: ColumnChoice) => {
    if (!cohortId) return;
    const result = await working(() => bridge.classList.preview(cohortId, columns));
    if (result) {
      setStep({ name: "review", opened, preview: result.value });
    }
  };

  const save = async (previewId: string, keys: readonly string[], reason: string) => {
    const result = await working(() => bridge.classList.save(previewId, keys, reason));
    if (result) {
      setStep({ name: "saved", counts: result.value });
      onSaved();
    }
  };

  const close = () => {
    void bridge.classList.cancel();
    setProblem(null);
    setStep({ name: "idle" });
  };

  // going back to the columns keeps the same opened file
  const backToColumns = (opened: OpenedClassList) => setStep({ name: "columns", opened });

  return { step, isBusy, problem, chooseFile, showChanges, save, close, backToColumns };
}

export type ClassListImport = ReturnType<typeof useClassListImport>;
