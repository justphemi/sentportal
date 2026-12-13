"use client";

import { useCallback, useEffect, useState } from "react";
import type { TranscriptCheck } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// what to know before making a student's transcript, and the ones made so far
export function useTranscriptCheck(cohortId: string, studentId: string) {
  const bridge = useBridge();
  const [check, setCheck] = useState<TranscriptCheck | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const result = await bridge.transcripts.check(cohortId, studentId);
    if (result.ok) {
      setCheck(result.value);
      setProblem(null);
    } else {
      setProblem(messageFor(result.reason));
    }
  }, [bridge, cohortId, studentId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { check, problem, reload };
}
