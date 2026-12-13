import type { EncryptedValue } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { auditLogTable } from "../../database/tables/audit-log-table";
import { coursesTable } from "../../database/tables/courses-table";
import type { RouteHandler } from "../../server/route-handler";

// saves a course's titles, with its audit entry, if nobody changed the
// course in the meantime
export const saveCourse: RouteHandler<ApiRoutes["saveCourse"]> = async (input, { tools, session }) =>
  tools.database.transaction(async (transaction) => {
    const [course] = await transaction
      .select({ updatedAt: coursesTable.updatedAt })
      .from(coursesTable)
      .where(eq(coursesTable.id, input.courseId))
      .for("update");
    if (!course) return fail("course-not-found");
    if (course.updatedAt.toISOString() !== input.expectedUpdatedAt) return fail("changed-elsewhere");

    const now = new Date();
    await transaction
      .update(coursesTable)
      .set({ encryptedDetails: input.encryptedDetails as EncryptedValue, updatedAt: now })
      .where(eq(coursesTable.id, input.courseId));
    await transaction.insert(auditLogTable).values({
      id: input.audit.auditId,
      accountId: session.account.id,
      deviceId: session.device.id,
      happenedAt: now,
      action: "course-changed",
      cohortId: null,
      studentId: null,
      courseId: input.courseId,
      encryptedDetails: input.audit.encryptedDetails as EncryptedValue,
    });
    await recordActivity(
      tools,
      { accountId: session.account.id, deviceId: session.device.id, action: "course-changed", details: { courseId: input.courseId } },
      transaction,
    );
    return succeed({ saved: true as const });
  });
