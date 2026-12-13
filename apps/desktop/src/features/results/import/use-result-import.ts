"use client";

import { useState } from "react";
import type { LayoutChoice, OpenedResultSheet, ResultsPreview, SavedCounts, SemesterChoice } from "../../../../electron/bridge/bridge-types";
import { useBridge } from "../../../bridge/use-bridge";
import { messageFor } from "../../../messages/failure-messages";

// the steps of uploading a result sheet. the layout step keeps the latest
// layout (found, from the ai, or as the advisor left it) and a count that
// changes when the ai answers, so the form starts again from its answer.
export type ResultImportStep =
  | { readonly name: "idle" }
  | { readonly name: "layout"; readonly opened: OpenedResultSheet; readonly layout: LayoutChoice; readonly version: number }
  | { readonly name: "review"; readonly opened: OpenedResultSheet; readonly layout: LayoutChoice; readonly preview: ResultsPreview }
  | { readonly name: "saved"; readonly counts: SavedCounts };

// runs one result sheet upload from choosing the file to saving it
export function useResultImport(choice: SemesterChoice | null, onSaved: () => void) {
  const bridge = useBridge();
  const [step, setStep] = useState<ResultImportStep>({ name: "idle" });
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
    if (!choice) return;
    const result = await working(() => bridge.results.chooseFile(choice));
    if (result?.value) {
      setStep({ name: "layout", opened: result.value, layout: result.value.layout, version: 0 });
    }
  };

  const askAi = async (opened: OpenedResultSheet, version: number) => {
    const result = await working(() => bridge.results.askAi());
    if (result) {
      setStep({ name: "layout", opened, layout: result.value, version: version + 1 });
    }
  };

  const showChanges = async (opened: OpenedResultSheet, layout: LayoutChoice) => {
    const result = await working(() => bridge.results.preview(layout));
    if (result) {
      setStep({ name: "review", opened, layout, preview: result.value });
    }
  };

  const save = async (previewId: string, keys: readonly string[], reason: string) => {
    const result = await working(() => bridge.results.save(previewId, keys, reason));
    if (result) {
      setStep({ name: "saved", counts: result.value });
      onSaved();
    }
  };

  const close = () => {
    void bridge.results.cancel();
    setProblem(null);
    setStep({ name: "idle" });
  };

  // going back keeps the same opened file and the layout last used
  const backToLayout = (opened: OpenedResultSheet, layout: LayoutChoice) => setStep({ name: "layout", opened, layout, version: 0 });

  return { step, isBusy, problem, chooseFile, askAi, showChanges, save, close, backToLayout };
}

export type ResultImport = ReturnType<typeof useResultImport>;
