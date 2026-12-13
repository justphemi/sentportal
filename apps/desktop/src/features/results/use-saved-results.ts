"use client";

import { useCallback, useEffect, useState } from "react";
import type { SavedResults, SemesterChoice } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// a class's saved results for the chosen semester, decrypted in the app
export function useSavedResults(choice: SemesterChoice | null) {
  const bridge = useBridge();
  const [results, setResults] = useState<SavedResults | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const cohortId = choice?.cohortId;
  const session = choice?.session;
  const semester = choice?.semester;

  const reload = useCallback(async () => {
    setProblem(null);
    if (!cohortId || !session || !semester) {
      setResults(null);
      return;
    }
    const result = await bridge.results.saved({ cohortId, session, semester });
    if (!result.ok) {
      setResults(null);
      setProblem(messageFor(result.reason));
      return;
    }
    setResults(result.value);
  }, [bridge, cohortId, session, semester]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { results, problem, reload };
}
