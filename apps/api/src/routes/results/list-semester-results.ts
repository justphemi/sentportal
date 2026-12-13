import type { LookupHash } from "@sentportal/crypto";
import { succeed, type ApiRoutes, type StoredResult } from "@sentportal/shared";
import { and, eq } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import { semesterResultsTable } from "../../database/tables/semester-results-table";
import { sheetLayoutsTable } from "../../database/tables/sheet-layouts-table";
import type { RouteHandler } from "../../server/route-handler";

// a class's saved results for one semester and its remembered sheet
// layout, still encrypted. the app decrypts them.
export const listSemesterResults: RouteHandler<ApiRoutes["listSemesterResults"]> = async (input, { tools, session }) => {
  const access = await checkClassAccess(tools, session, input.cohortId);
  if (!access.ok) {
    return access;
  }
  const rows = await tools.database
    .select()
    .from(semesterResultsTable)
    .where(and(eq(semesterResultsTable.cohortId, input.cohortId), eq(semesterResultsTable.semesterLookup, input.semesterLookup as LookupHash)));
  const [layout] = await tools.database
    .select({ encryptedLayout: sheetLayoutsTable.encryptedLayout })
    .from(sheetLayoutsTable)
    .where(eq(sheetLayoutsTable.cohortId, input.cohortId));

  const records = rows.map(
    (row): StoredResult => ({
      recordId: row.id,
      studentId: row.studentId,
      encryptedResult: row.encryptedResult,
      updatedAt: row.updatedAt.toISOString(),
    }),
  );
  return succeed({ records, encryptedLayout: layout?.encryptedLayout ?? null });
};
