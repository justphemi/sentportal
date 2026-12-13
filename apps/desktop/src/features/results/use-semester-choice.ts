"use client";

import { type Semester, type StudiedSession } from "@sentportal/shared";
import { useEffect, useState } from "react";
import type { SemesterChoice } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// which session and semester of a class the results page is showing.
// it starts on the class's latest session, first semester.
export function useSemesterChoice(cohortId: string | null) {
  const bridge = useBridge();
  const [sessions, setSessions] = useState<readonly StudiedSession[] | null>(null);
  const [session, setSession] = useState<string | null>(null);
  const [semester, setSemester] = useState<Semester>("first");
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setSessions(null);
    setSession(null);
    setProblem(null);
    if (!cohortId) return;
    void bridge.results.sessions(cohortId).then((result) => {
      if (!result.ok) {
        setProblem(messageFor(result.reason));
        return;
      }
      setSessions(result.value);
      setSession(result.value[0]?.session ?? null);
    });
  }, [bridge, cohortId]);

  const choice: SemesterChoice | null = cohortId && session ? { cohortId, session, semester } : null;
  return { sessions, session, setSession, semester, setSemester, choice, problem };
}
