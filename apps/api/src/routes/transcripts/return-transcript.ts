import type { EncryptedValue } from "@sentportal/crypto";
import { succeed, transcriptSerial, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { transcriptReturnsTable } from "../../database/tables/transcript-returns-table";
import { transcriptsTable } from "../../database/tables/transcripts-table";
import { transcriptReturnedEmail } from "../../email/transcript-emails";
import type { RouteHandler } from "../../server/route-handler";
import { transcriptToChange } from "./change-status";
import { emailOfAccount } from "./staff-emails";

// the hod sends a submitted transcript back as a draft with a comment, and
// whoever submitted it is emailed a link
export const returnTranscript: RouteHandler<ApiRoutes["returnTranscript"]> = async (input, { tools, session }) => {
  const returned = await tools.database.transaction(async (transaction) => {
    const row = await transcriptToChange(tools, session, input.transcriptId, ["awaiting-signature"], transaction);
    if (!row.ok) return row;
    await transaction.insert(transcriptReturnsTable).values({
      id: input.returnId,
      transcriptId: row.value.id,
      returnedBy: session.account.id,
      encryptedComment: input.encryptedComment as EncryptedValue,
    });
    await transaction.update(transcriptsTable).set({ status: "draft" }).where(eq(transcriptsTable.id, row.value.id));
    await recordActivity(
      tools,
      {
        accountId: session.account.id,
        deviceId: session.device.id,
        action: "transcript-returned",
        details: { cohortId: row.value.cohortId, serial: transcriptSerial(row.value.serialNumber, row.value.madeAt) },
      },
      transaction,
    );
    return succeed(row.value);
  });
  if (!returned.ok) {
    return returned;
  }
  const submitter = returned.value.submittedBy ?? returned.value.madeBy;
  const email = await emailOfAccount(tools, submitter);
  const emailed = email ? await tools.sendEmail(transcriptReturnedEmail(email, input.transcriptId)) : false;
  return succeed({ emailed });
};
