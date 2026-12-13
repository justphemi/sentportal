"use client";

import { useCallback, useEffect, useState } from "react";
import type { StudentRow } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// the saved students of one class, decrypted, in reg number order
export function useStudents(cohortId: string | null) {
  const bridge = useBridge();
  const [students, setStudents] = useState<readonly StudentRow[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!cohortId) {
      setStudents(null);
      return;
    }
    const result = await bridge.classList.students(cohortId);
    if (result.ok) {
      setStudents(result.value);
      setProblem(null);
    } else {
      setProblem(messageFor(result.reason));
    }
  }, [bridge, cohortId]);

  useEffect(() => {
    setStudents(null);
    void reload();
  }, [reload]);

  return { students, problem, reload };
}
