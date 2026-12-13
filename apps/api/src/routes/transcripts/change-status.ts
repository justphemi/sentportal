import type { TranscriptStatus } from "@sentportal/shared";
import { fail, succeed, type Result } from "@sentportal/shared";
import type { DatabaseTransaction } from "../../database/connect-database";
import type { ApiTools, LoggedInSession } from "../../server/api-tools";
import { loadTranscript, type TranscriptRow } from "./load-transcript";

type ChangeFailure = "transcript-not-found" | "class-not-found" | "not-your-class" | "wrong-status";

// loads and locks a transcript and checks it is in one of the statuses a
// change can start from, e.g. only a draft can be submitted
export async function transcriptToChange(
  tools: ApiTools,
  session: LoggedInSession,
  transcriptId: string,
  from: readonly TranscriptStatus[],
  transaction: DatabaseTransaction,
): Promise<Result<TranscriptRow, ChangeFailure>> {
  const row = await loadTranscript(tools, session, transcriptId, transaction);
  if (!row.ok) return row;
  return from.includes(row.value.status) ? succeed(row.value) : fail("wrong-status");
}
