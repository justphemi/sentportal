import { createHash } from "node:crypto";
import { fail, succeed, transcriptSerial, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { transcriptsTable } from "../../database/tables/transcripts-table";
import { transcriptForStudentEmail } from "../../email/transcript-emails";
import type { RouteHandler } from "../../server/route-handler";
import { loadTranscript } from "./load-transcript";

// emails the signed pdf to the student. only the exact pdf that was signed
// can be sent (its sha-256 must match), so this can't be used to send
// anything else. the pdf passes through the server and isn't kept.
export const sendTranscriptToStudent: RouteHandler<ApiRoutes["sendTranscriptToStudent"]> = async (input, { tools, session }) => {
  const row = await loadTranscript(tools, session, input.transcriptId);
  if (!row.ok) {
    return row;
  }
  if ((row.value.status !== "signed" && row.value.status !== "sent") || !row.value.pdfHash) {
    return fail("not-signed");
  }
  const pdf = Buffer.from(input.signedPdf, "base64");
  if (createHash("sha256").update(pdf).digest("hex") !== row.value.pdfHash) {
    return fail("not-the-signed-pdf");
  }

  const serial = transcriptSerial(row.value.serialNumber, row.value.madeAt);
  const verifyAddress = `${tools.settings.publicAddress}/verify/${serial}`;
  const sent = await tools.sendEmail(transcriptForStudentEmail(input.email, serial, verifyAddress, pdf));
  if (!sent) {
    return fail("email-not-sent");
  }
  const sentAt = new Date();
  await tools.database.transaction(async (transaction) => {
    await transaction.update(transcriptsTable).set({ status: "sent", sentAt }).where(eq(transcriptsTable.id, row.value.id));
    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "transcript-sent", details: { cohortId: row.value.cohortId, serial } },
      transaction,
    );
  });
  return succeed({ sentAt: sentAt.toISOString() });
};
