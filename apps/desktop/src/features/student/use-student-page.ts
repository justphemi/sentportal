"use client";

import { useCallback, useEffect, useState } from "react";
import type { StudentPage } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// one student's record and history, decrypted in the app
export function useStudentPage(cohortId: string | null, studentId: string | null) {
  const bridge = useBridge();
  const [page, setPage] = useState<StudentPage | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!cohortId || !studentId) {
      setProblem(messageFor("no-such-student"));
      return;
    }
    const result = await bridge.records.student(cohortId, studentId);
    if (result.ok) {
      setPage(result.value);
      setProblem(null);
    } else {
      setProblem(messageFor(result.reason));
    }
  }, [bridge, cohortId, studentId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { page, problem, reload };
}
