import { succeed, type ApiRoutes, type StoredResult } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import { semesterResultsTable } from "../../database/tables/semester-results-table";
import type { RouteHandler } from "../../server/route-handler";

// every saved result of a class, all semesters, still encrypted
export const listClassResults: RouteHandler<ApiRoutes["listClassResults"]> = async (input, { tools, session }) => {
  const access = await checkClassAccess(tools, session, input.cohortId);
  if (!access.ok) {
    return access;
  }
  const rows = await tools.database.select().from(semesterResultsTable).where(eq(semesterResultsTable.cohortId, input.cohortId));
  const records = rows.map(
    (row): StoredResult => ({
      recordId: row.id,
      studentId: row.studentId,
      encryptedResult: row.encryptedResult,
      updatedAt: row.updatedAt.toISOString(),
    }),
  );
  return succeed({ records });
};
