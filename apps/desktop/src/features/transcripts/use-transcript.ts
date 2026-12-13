"use client";

import { useCallback, useEffect, useState } from "react";
import type { TranscriptView } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// one transcript, decrypted in the app
export function useTranscript(transcriptId: string | null) {
  const bridge = useBridge();
  const [transcript, setTranscript] = useState<TranscriptView | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!transcriptId) {
      setProblem(messageFor("transcript-not-found"));
      return;
    }
    const result = await bridge.transcripts.get(transcriptId);
    if (result.ok) {
      setTranscript(result.value);
      setProblem(null);
    } else {
      setProblem(messageFor(result.reason));
    }
  }, [bridge, transcriptId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { transcript, problem, reload };
}
