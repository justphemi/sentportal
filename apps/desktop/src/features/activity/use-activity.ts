"use client";

import { useEffect, useState } from "react";
import type { ActivityFilter, ActivityView } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// the activity log for the hod, read again whenever the filter changes
export function useActivity(filter: ActivityFilter) {
  const bridge = useBridge();
  const [view, setView] = useState<ActivityView | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { accountId, since, until } = filter;

  useEffect(() => {
    let isCurrent = true;
    void bridge.activity.list({ accountId, since, until }).then((result) => {
      if (!isCurrent) return;
      if (result.ok) {
        setView(result.value);
        setProblem(null);
      } else {
        setProblem(messageFor(result.reason));
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [bridge, accountId, since, until]);

  return { view, problem };
}
