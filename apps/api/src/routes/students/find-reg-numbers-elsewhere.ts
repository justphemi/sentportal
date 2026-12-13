import type { LookupHash } from "@sentportal/crypto";
import { succeed, type ApiRoutes } from "@sentportal/shared";
import { and, inArray, ne } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import { studentsTable } from "../../database/tables/students-table";
import type { RouteHandler } from "../../server/route-handler";

// which of these reg numbers already belong to a student in another class.
// it answers only yes or no for each: never which class, or who it is.
export const findRegNumbersElsewhere: RouteHandler<ApiRoutes["findRegNumbersElsewhere"]> = async (input, { tools, session }) => {
  const access = await checkClassAccess(tools, session, input.cohortId);
  if (!access.ok) {
    return access;
  }
  if (input.regNumberLookups.length === 0) {
    return succeed({ elsewhere: [] });
  }
  const rows = await tools.database
    .select({ lookup: studentsTable.regNumberLookup })
    .from(studentsTable)
    .where(
      and(
        inArray(studentsTable.regNumberLookup, input.regNumberLookups as LookupHash[]),
        ne(studentsTable.cohortId, input.cohortId),
      ),
    );
  return succeed({ elsewhere: rows.map((row) => row.lookup) });
};
