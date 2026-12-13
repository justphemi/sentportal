"use client";

import Link from "next/link";
import type { Account } from "@sentportal/shared";
import { useEffect, useState } from "react";
import type { TranscriptRow } from "../../../electron/bridge/bridge-types";
import { ScreenGate } from "../../app-state/screen-gate";
import { useBridge } from "../../bridge/use-bridge";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { TranscriptsTable } from "../../features/transcripts/transcripts-table";
import { messageFor } from "../../messages/failure-messages";

// every transcript this person can see. the hod sees what is waiting for
// their signature first; an advisor sees drafts the hod returned first.
function TranscriptsContent({ account }: { readonly account: Account }) {
  const bridge = useBridge();
  const [rows, setRows] = useState<readonly TranscriptRow[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void bridge.transcripts.list().then((result) => {
      if (result.ok) setRows(result.value);
      else setProblem(messageFor(result.reason));
    });
  }, [bridge]);

  const isHod = account.role === "hod";
  const waiting = (rows ?? []).filter((row) => row.status === "awaiting-signature");
  const drafts = (rows ?? []).filter((row) => row.status === "draft");

  return (
    <section>
      <h1>Transcripts</h1>
      {isHod && (
        <p>
          <Link href="/signature/">Your signature</Link>
        </p>
      )}
      <ProblemText message={problem} />
      {rows && (
        <>
          <h2>{isHod ? `Waiting for your signature (${waiting.length})` : `Waiting for the HOD (${waiting.length})`}</h2>
          <TranscriptsTable rows={waiting} showsStudent empty="Nothing is waiting." />
          {!isHod && (
            <>
              <h2>Drafts ({drafts.length})</h2>
              <TranscriptsTable rows={drafts} showsStudent empty="No drafts. Make a transcript from a student's page." />
            </>
          )}
          <h2>All transcripts ({rows.length})</h2>
          <TranscriptsTable rows={rows} showsStudent empty="No transcripts yet. Make one from a student's page." />
        </>
      )}
    </section>
  );
}

export default function TranscriptsPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          <TranscriptsContent account={state.account} />
        </AppShell>
      )}
    </ScreenGate>
  );
}
