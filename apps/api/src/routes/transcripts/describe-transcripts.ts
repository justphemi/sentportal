import { transcriptSerial, type StoredTranscript } from "@sentportal/shared";
import { asc, inArray } from "drizzle-orm";
import { readAccount } from "../../access/account-details";
import { accountsTable } from "../../database/tables/accounts-table";
import { transcriptReturnsTable } from "../../database/tables/transcript-returns-table";
import type { ApiTools } from "../../server/api-tools";
import type { TranscriptRow } from "./load-transcript";

// transcript rows as the app sees them: serials, the names of who made,
// signed and returned each, and the returns oldest first. the snapshot and
// comments stay encrypted.
export async function describeTranscripts(tools: ApiTools, rows: readonly TranscriptRow[]): Promise<StoredTranscript[]> {
  if (rows.length === 0) return [];
  const returns = await tools.database
    .select()
    .from(transcriptReturnsTable)
    .where(inArray(transcriptReturnsTable.transcriptId, rows.map((row) => row.id)))
    .orderBy(asc(transcriptReturnsTable.returnedAt));

  const accountIds = new Set<string>();
  for (const row of rows) {
    accountIds.add(row.madeBy);
    if (row.signedBy) accountIds.add(row.signedBy);
  }
  for (const each of returns) accountIds.add(each.returnedBy);
  const accounts = await tools.database.select().from(accountsTable).where(inArray(accountsTable.id, [...accountIds]));
  const names = new Map(accounts.map((account) => [account.id, readAccount(tools.serverLocker, account)?.name ?? "Unreadable account"]));
  const nameOf = (accountId: string) => names.get(accountId) ?? "Unknown account";

  return rows.map((row) => ({
    transcriptId: row.id,
    cohortId: row.cohortId,
    studentId: row.studentId,
    serial: transcriptSerial(row.serialNumber, row.madeAt),
    status: row.status,
    madeAt: row.madeAt.toISOString(),
    madeByName: nameOf(row.madeBy),
    submittedAt: row.submittedAt?.toISOString() ?? null,
    signedAt: row.signedAt?.toISOString() ?? null,
    signedByName: row.signedBy ? nameOf(row.signedBy) : null,
    sentAt: row.sentAt?.toISOString() ?? null,
    pdfHash: row.pdfHash,
    encryptedSnapshot: row.encryptedSnapshot,
    returns: returns
      .filter((each) => each.transcriptId === row.id)
      .map((each) => ({
        returnId: each.id,
        returnedAt: each.returnedAt.toISOString(),
        byName: nameOf(each.returnedBy),
        encryptedComment: each.encryptedComment,
      })),
  }));
}
