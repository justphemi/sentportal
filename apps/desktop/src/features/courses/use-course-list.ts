"use client";

import { useCallback, useEffect, useState } from "react";
import type { CourseList } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// the course list with its history, decrypted in the app
export function useCourseList() {
  const bridge = useBridge();
  const [list, setList] = useState<CourseList | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const result = await bridge.courses.list();
    if (result.ok) {
      setList(result.value);
      setProblem(null);
    } else {
      setProblem(messageFor(result.reason));
    }
  }, [bridge]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { list, problem, reload };
}
