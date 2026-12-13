import { fail, succeed, type Result } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import type { DatabaseTransaction } from "../../database/connect-database";
import { transcriptsTable } from "../../database/tables/transcripts-table";
import type { ApiTools, LoggedInSession } from "../../server/api-tools";

export type TranscriptRow = typeof transcriptsTable.$inferSelect;

// one transcript of a class this person may work on. inside a transaction
// the row is locked, so two changes to it can't cross.
export async function loadTranscript(
  tools: ApiTools,
  session: LoggedInSession,
  transcriptId: string,
  transaction?: DatabaseTransaction,
): Promise<Result<TranscriptRow, "transcript-not-found" | "class-not-found" | "not-your-class">> {
  const query = (transaction ?? tools.database).select().from(transcriptsTable).where(eq(transcriptsTable.id, transcriptId)).limit(1);
  const [row] = transaction ? await query.for("update") : await query;
  if (!row) {
    return fail("transcript-not-found");
  }
  const access = await checkClassAccess(tools, session, row.cohortId, transaction);
  return access.ok ? succeed(row) : access;
}
