import { succeed, transcriptSerial, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { transcriptsTable } from "../../database/tables/transcripts-table";
import { transcriptWaitingEmail } from "../../email/transcript-emails";
import type { RouteHandler } from "../../server/route-handler";
import { transcriptToChange } from "./change-status";
import { emailOfHod } from "./staff-emails";

// sends a draft to the hod for signing, then emails the hod a link to it.
// the transcript is submitted even if the email fails: the hod also sees it
// under Transcripts in the app.
export const submitTranscript: RouteHandler<ApiRoutes["submitTranscript"]> = async (input, { tools, session }) => {
  const submitted = await tools.database.transaction(async (transaction) => {
    const row = await transcriptToChange(tools, session, input.transcriptId, ["draft"], transaction);
    if (!row.ok) return row;
    await transaction
      .update(transcriptsTable)
      .set({ status: "awaiting-signature", submittedAt: new Date(), submittedBy: session.account.id })
      .where(eq(transcriptsTable.id, row.value.id));
    await recordActivity(
      tools,
      {
        accountId: session.account.id,
        deviceId: session.device.id,
        action: "transcript-submitted",
        details: { cohortId: row.value.cohortId, serial: transcriptSerial(row.value.serialNumber, row.value.madeAt) },
      },
      transaction,
    );
    return succeed(row.value);
  });
  if (!submitted.ok) {
    return submitted;
  }
  const hodEmail = await emailOfHod(tools);
  const emailed = hodEmail ? await tools.sendEmail(transcriptWaitingEmail(hodEmail, input.transcriptId)) : false;
  return succeed({ emailed });
};
