"use client";

import Link from "next/link";
import type { Account } from "@sentportal/shared";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import tableStyles from "../../components/data-table.module.css";
import { ProblemText } from "../../components/problem-text";
import { formatDateTime } from "../../format/format-date";
import { statusLabels } from "../../features/transcripts/status-labels";
import { TranscriptActions } from "../../features/transcripts/transcript-actions";
import { TranscriptContents } from "../../features/transcripts/transcript-contents";
import { useTranscript } from "../../features/transcripts/use-transcript";

// one transcript: where it is in the workflow, what to do next, the hod's
// comments, and what it shows. reached as /transcript/?id=..., including
// from the link in the hod's email.
function TranscriptContent({ account }: { readonly account: Account }) {
  const params = useSearchParams();
  const { transcript, problem, reload } = useTranscript(params.get("id"));

  return (
    <section>
      <div>
        <Link href="/transcripts/">All transcripts</Link>
      </div>
      <ProblemText message={problem} />
      {transcript && (
        <>
          <h1>{transcript.serial}</h1>
          <p>
            {transcript.name}, {transcript.regNumber}, {transcript.classLabel}.{" "}
            <Link href={`/student/?class=${transcript.cohortId}&id=${transcript.studentId}`}>Student's record</Link>
          </p>
          <p>
            {statusLabels[transcript.status]}. Made {formatDateTime(transcript.madeAt)} by {transcript.madeByName}
            {transcript.submittedAt ? `, submitted ${formatDateTime(transcript.submittedAt)}` : ""}
            {transcript.signedAt ? `, signed ${formatDateTime(transcript.signedAt)} by ${transcript.signedByName ?? "the HOD"}` : ""}
            {transcript.sentAt ? `, emailed to the student ${formatDateTime(transcript.sentAt)}` : ""}.
          </p>
          <TranscriptActions transcript={transcript} role={account.role} onChanged={() => void reload()} />
          {transcript.pdfHash && (
            <p className="muted">
              Anyone can check it at {transcript.verifyAddress}. Fingerprint of the signed PDF: {transcript.pdfHash}
            </p>
          )}
          {transcript.returns.length > 0 && (
            <>
              <h2>Comments from the HOD</h2>
              <div className={tableStyles.wrapper}>
                <table className={tableStyles.table}>
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Who</th>
                      <th>Comment</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transcript.returns.map((each) => (
                      <tr key={each.returnedAt}>
                        <td>{formatDateTime(each.returnedAt)}</td>
                        <td>{each.byName}</td>
                        <td>{each.comment}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {transcript.status === "draft" && (
                <p className="muted">If the record needed fixing, fix it on the student's page and make a new transcript; this one shows the record as it was when it was made.</p>
              )}
            </>
          )}
          <TranscriptContents transcript={transcript} />
        </>
      )}
    </section>
  );
}

export default function TranscriptPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <Suspense>
            <TranscriptContent account={state.account} />
          </Suspense>
        </AppShell>
      )}
    </ScreenGate>
  );
}
