"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StudentRecord } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import { ProblemText } from "../../components/problem-text";
import { messageFor } from "../../messages/failure-messages";
import { TranscriptsTable } from "./transcripts-table";
import { useTranscriptCheck } from "./use-transcript-check";

// making a student's unofficial transcript, and every one made before,
// newest first.
// warnings are shown first; none of them stop it being made. a new
// transcript opens on its own page, to be saved, submitted or signed.
export function TranscriptSection({ record }: { readonly record: StudentRecord }) {
  const bridge = useBridge();
  const router = useRouter();
  const { check, problem } = useTranscriptCheck(record.cohortId, record.studentId);
  const [isMaking, setIsMaking] = useState(false);
  const [makeProblem, setMakeProblem] = useState<string | null>(null);

  const make = async () => {
    setIsMaking(true);
    setMakeProblem(null);
    const result = await bridge.transcripts.make(record.cohortId, record.studentId);
    setIsMaking(false);
    if (result.ok) router.push(`/transcript/?id=${result.value.transcriptId}`);
    else setMakeProblem(messageFor(result.reason));
  };

  return (
    <>
      <h2>Transcript</h2>
      <ProblemText message={problem} />
      {check && (
        <>
          {check.warnings.length > 0 && (
            <ul>
              {check.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
          {check.canMake ? (
            <div>
              <Button kind="main" isBusy={isMaking} busyText="Making the transcript" onClick={() => void make()}>
                Make transcript
              </Button>
            </div>
          ) : (
            <p className="muted">There are no results to put on a transcript yet.</p>
          )}
          <ProblemText message={makeProblem} />
          {check.made.length > 0 && (
            <>
              <h3>Every transcript made for this student, newest first</h3>
              <p className="muted">Each one is kept as it was made, signed or not. A new one never replaces an older one.</p>
              <TranscriptsTable rows={check.made} showsStudent={false} empty="" />
            </>
          )}
        </>
      )}
    </>
  );
}
