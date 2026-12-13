import { mostListedTranscripts, succeed, type ApiRoutes } from "@sentportal/shared";
import { and, desc, eq, inArray, type SQL } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import { cohortAdvisorsTable } from "../../database/tables/cohort-advisors-table";
import { transcriptsTable } from "../../database/tables/transcripts-table";
import type { RouteHandler } from "../../server/route-handler";
import { describeTranscripts } from "./describe-transcripts";

// transcripts newest first: one class's (or one student's), or every
// class's this person can see
export const listTranscripts: RouteHandler<ApiRoutes["listTranscripts"]> = async (input, { tools, session }) => {
  let where: SQL | undefined;
  if (input.cohortId) {
    const access = await checkClassAccess(tools, session, input.cohortId);
    if (!access.ok) {
      return access;
    }
    where = input.studentId
      ? and(eq(transcriptsTable.cohortId, input.cohortId), eq(transcriptsTable.studentId, input.studentId))
      : eq(transcriptsTable.cohortId, input.cohortId);
  } else if (session.account.role !== "hod") {
    const mine = await tools.database
      .select({ cohortId: cohortAdvisorsTable.cohortId })
      .from(cohortAdvisorsTable)
      .where(eq(cohortAdvisorsTable.accountId, session.account.id));
    if (mine.length === 0) {
      return succeed({ transcripts: [] });
    }
    where = inArray(transcriptsTable.cohortId, mine.map((each) => each.cohortId));
  }

  const rows = await tools.database.select().from(transcriptsTable).where(where).orderBy(desc(transcriptsTable.madeAt), desc(transcriptsTable.serialNumber)).limit(mostListedTranscripts);
  return succeed({ transcripts: await describeTranscripts(tools, rows) });
};
