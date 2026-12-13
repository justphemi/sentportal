import { succeed, type ApiRoutes, type StoredCourse } from "@sentportal/shared";
import { asc } from "drizzle-orm";
import { coursesTable } from "../../database/tables/courses-table";
import type { RouteHandler } from "../../server/route-handler";

// the whole course list, still encrypted. every approved computer can read it.
export const listCourses: RouteHandler<ApiRoutes["listCourses"]> = async (_input, { tools }) => {
  const rows = await tools.database.select().from(coursesTable).orderBy(asc(coursesTable.addedAt));
  const courses = rows.map(
    (row): StoredCourse => ({ courseId: row.id, encryptedDetails: row.encryptedDetails, updatedAt: row.updatedAt.toISOString() }),
  );
  return succeed({ courses });
};
