import { succeed, type ApiRoutes, type StoredStudent } from "@sentportal/shared";
import { asc, eq } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import { studentsTable } from "../../database/tables/students-table";
import type { RouteHandler } from "../../server/route-handler";

// every student in one class, still encrypted. the app decrypts and sorts them.
export const listStudents: RouteHandler<ApiRoutes["listStudents"]> = async (input, { tools, session }) => {
  const access = await checkClassAccess(tools, session, input.cohortId);
  if (!access.ok) {
    return access;
  }
  const rows = await tools.database
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.cohortId, input.cohortId))
    .orderBy(asc(studentsTable.addedAt));

  const students = rows.map(
    (row): StoredStudent => ({ id: row.id, encryptedDetails: row.encryptedDetails, updatedAt: row.updatedAt.toISOString() }),
  );
  return succeed({ students });
};
