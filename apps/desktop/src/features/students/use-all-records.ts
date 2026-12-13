"use client";

import { useEffect, useState } from "react";
import type { AllRecords } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// every student this person can see, with all their results, decrypted in the app
export function useAllRecords() {
  const bridge = useBridge();
  const [records, setRecords] = useState<AllRecords | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void bridge.records.all().then((result) => {
      if (result.ok) {
        setRecords(result.value);
      } else {
        setProblem(messageFor(result.reason));
      }
    });
  }, [bridge]);

  return { records, problem };
}
