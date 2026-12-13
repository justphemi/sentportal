import { fail, succeed, transcriptSerial, type ApiRoutes } from "@sentportal/shared";
import type { EncryptedValue } from "@sentportal/crypto";
import { and, eq } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import { recordActivity } from "../../activity/record-activity";
import { studentsTable } from "../../database/tables/students-table";
import { transcriptsTable } from "../../database/tables/transcripts-table";
import type { RouteHandler } from "../../server/route-handler";

// keeps a new transcript's snapshot and gives it its serial
export const makeTranscript: RouteHandler<ApiRoutes["makeTranscript"]> = async (input, { tools, session }) =>
  tools.database.transaction(async (transaction) => {
    const access = await checkClassAccess(tools, session, input.cohortId, transaction);
    if (!access.ok) {
      return access;
    }
    const [student] = await transaction
      .select({ id: studentsTable.id })
      .from(studentsTable)
      .where(and(eq(studentsTable.id, input.studentId), eq(studentsTable.cohortId, input.cohortId)));
    if (!student) {
      return fail("student-not-found");
    }
    const [made] = await transaction
      .insert(transcriptsTable)
      .values({
        id: input.transcriptId,
        cohortId: input.cohortId,
        studentId: input.studentId,
        encryptedSnapshot: input.encryptedSnapshot as EncryptedValue,
        madeBy: session.account.id,
      })
      .returning({ serialNumber: transcriptsTable.serialNumber, madeAt: transcriptsTable.madeAt });
    if (!made) {
      throw new Error("transcript wasn't saved");
    }
    const serial = transcriptSerial(made.serialNumber, made.madeAt);
    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "transcript-made", details: { cohortId: input.cohortId, serial } },
      transaction,
    );
    return succeed({ serial, madeAt: made.madeAt.toISOString() });
  });
