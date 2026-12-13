"use client";

import { useEffect, useState } from "react";
import type { HistoryLine } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// every change made to a class's list and results, newest first
export function useClassHistory(cohortId: string | null) {
  const bridge = useBridge();
  const [lines, setLines] = useState<readonly HistoryLine[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setLines(null);
    if (!cohortId) return;
    void bridge.history.forClass(cohortId).then((result) => {
      if (result.ok) {
        setLines(result.value);
        setProblem(null);
      } else {
        setProblem(messageFor(result.reason));
      }
    });
  }, [bridge, cohortId]);

  return { lines, problem };
}
