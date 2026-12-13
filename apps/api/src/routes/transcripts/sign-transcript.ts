import type { EncryptedValue } from "@sentportal/crypto";
import { succeed, transcriptSerial, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { transcriptsTable } from "../../database/tables/transcripts-table";
import type { RouteHandler } from "../../server/route-handler";
import { transcriptToChange } from "./change-status";

// the hod signs a submitted transcript, or a draft directly. the app sends
// the signed pdf encrypted, with its sha-256 for the verify page.
export const signTranscript: RouteHandler<ApiRoutes["signTranscript"]> = async (input, { tools, session }) =>
  tools.database.transaction(async (transaction) => {
    const row = await transcriptToChange(tools, session, input.transcriptId, ["draft", "awaiting-signature"], transaction);
    if (!row.ok) return row;
    const signedAt = new Date();
    await transaction
      .update(transcriptsTable)
      .set({
        status: "signed",
        signedAt,
        signedBy: session.account.id,
        pdfHash: input.pdfHash,
        encryptedSignedPdf: input.encryptedSignedPdf as EncryptedValue,
      })
      .where(eq(transcriptsTable.id, row.value.id));
    await recordActivity(
      tools,
      {
        accountId: session.account.id,
        deviceId: session.device.id,
        action: "transcript-signed",
        details: { cohortId: row.value.cohortId, serial: transcriptSerial(row.value.serialNumber, row.value.madeAt) },
      },
      transaction,
    );
    return succeed({ signedAt: signedAt.toISOString() });
  });
