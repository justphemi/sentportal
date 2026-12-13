"use client";

import Link from "next/link";
import type { Role } from "@sentportal/shared";
import { useState } from "react";
import type { TranscriptView } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import styles from "../../components/import-steps.module.css";
import { ProblemText } from "../../components/problem-text";
import { TextArea } from "../../components/text-area";
import { messageFor } from "../../messages/failure-messages";

type Asking = "nothing" | "sign" | "return" | "send";

// what can be done with a transcript, by who is looking and where it is in
// the workflow. signing and sending ask once more first, as neither can be
// undone.
export function TranscriptActions({
  transcript,
  role,
  onChanged,
}: {
  readonly transcript: TranscriptView;
  readonly role: Role;
  readonly onChanged: () => void;
}) {
  const bridge = useBridge();
  const [asking, setAsking] = useState<Asking>("nothing");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // runs one action; changed is true when the transcript moved on
  const run = async (name: string, call: () => Promise<{ ok: true; value: unknown } | { ok: false; reason: string }>, done: (value: unknown) => string | null, changed: boolean) => {
    setBusy(name);
    setProblem(null);
    setNote(null);
    const result = await call();
    setBusy(null);
    if (!result.ok) {
      setProblem(messageFor(result.reason));
      return;
    }
    setAsking("nothing");
    setNote(done(result.value));
    if (changed) onChanged();
  };

  const { status, transcriptId } = transcript;
  const isHod = role === "hod";
  const isSigned = status === "signed" || status === "sent";
  const canSign = isHod && (status === "draft" || status === "awaiting-signature");

  return (
    <div className={styles.step}>
      <div className={styles.buttons}>
        {status === "draft" && !isHod && (
          <Button
            kind="main"
            isBusy={busy === "submit"}
            busyText="Submitting"
            disabled={busy !== null}
            onClick={() =>
              void run("submit", () => bridge.transcripts.submit(transcriptId), (value) =>
                (value as { emailed: boolean }).emailed ? "Submitted. The HOD has been emailed a link." : "Submitted. The email to the HOD couldn't be sent, but it is under their Transcripts.", true)
            }
          >
            Submit to HOD
          </Button>
        )}
        {canSign && asking === "nothing" && (
          <Button kind="main" disabled={busy !== null} onClick={() => setAsking("sign")}>
            Sign
          </Button>
        )}
        {isHod && status === "awaiting-signature" && asking === "nothing" && (
          <Button disabled={busy !== null} onClick={() => setAsking("return")}>
            Return with a comment
          </Button>
        )}
        {isHod && isSigned && transcript.studentEmail && asking === "nothing" && (
          <Button kind={status === "signed" ? "main" : "plain"} disabled={busy !== null} onClick={() => setAsking("send")}>
            {status === "sent" ? "Email to the student again" : "Email to the student"}
          </Button>
        )}
        <Button
          isBusy={busy === "save"}
          busyText="Making the PDF"
          disabled={busy !== null}
          onClick={() => void run("save", () => bridge.transcripts.savePdf(transcriptId), (saved) => (saved ? "Saved the PDF." : null), false)}
        >
          {isSigned ? "Save signed PDF" : "Save unsigned PDF"}
        </Button>
      </div>

      {asking === "sign" && (
        <>
          <p>Sign this transcript? Your signature, today's date and a QR code for checking it are added, and it can't be changed after.</p>
          <div className={styles.buttons}>
            <Button
              kind="main"
              isBusy={busy === "sign"}
              busyText="Signing"
              onClick={() => void run("sign", () => bridge.transcripts.sign(transcriptId), () => "Signed.", true)}
            >
              Sign now
            </Button>
            <Button kind="quiet" onClick={() => setAsking("nothing")}>
              Cancel
            </Button>
          </div>
        </>
      )}

      {asking === "return" && (
        <>
          <div className={styles.reason}>
            <TextArea label="Comment for the advisor" value={comment} onChange={setComment} maxLength={1000} />
          </div>
          <div className={styles.buttons}>
            <Button
              kind="main"
              isBusy={busy === "return"}
              busyText="Returning"
              onClick={() =>
                void run("return", () => bridge.transcripts.returnWithComment(transcriptId, comment), (value) =>
                  (value as { emailed: boolean }).emailed ? "Returned. The advisor has been emailed a link." : "Returned.", true)
              }
            >
              Return
            </Button>
            <Button kind="quiet" onClick={() => setAsking("nothing")}>
              Cancel
            </Button>
          </div>
        </>
      )}

      {asking === "send" && (
        <>
          <p>Email the signed PDF to {transcript.studentEmail}?</p>
          <div className={styles.buttons}>
            <Button
              kind="main"
              isBusy={busy === "send"}
              busyText="Sending"
              onClick={() => void run("send", () => bridge.transcripts.sendToStudent(transcriptId), (value) => `Sent to ${(value as { sentTo: string }).sentTo}.`, true)}
            >
              Send
            </Button>
            <Button kind="quiet" onClick={() => setAsking("nothing")}>
              Cancel
            </Button>
          </div>
        </>
      )}

      {isHod && isSigned && !transcript.studentEmail && <p className="muted">The class list has no email for this student, so the PDF can't be emailed. Save it and send it another way.</p>}
      {!isHod && status === "awaiting-signature" && <p className="muted">Waiting for the HOD to sign it.</p>}
      <ProblemText message={problem} />
      {problem === messageFor("no-signature") && (
        <p>
          <Link href="/signature/">Add your signature</Link>
        </p>
      )}
      {note && <p role="status">{note}</p>}
    </div>
  );
}
