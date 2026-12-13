import type { EncryptedValue, LookupHash } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { and, eq, inArray } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import { recordActivity } from "../../activity/record-activity";
import { isDuplicateError } from "../../database/is-duplicate-error";
import { auditLogTable } from "../../database/tables/audit-log-table";
import { coursesTable } from "../../database/tables/courses-table";
import { semesterResultsTable } from "../../database/tables/semester-results-table";
import { sheetLayoutsTable } from "../../database/tables/sheet-layouts-table";
import { studentsTable } from "../../database/tables/students-table";
import type { RouteHandler } from "../../server/route-handler";
import { resultsAuditMatches } from "./results-audit-matches";

type SaveFailure = "student-not-found" | "record-not-found" | "changed-elsewhere";

// thrown inside the transaction to undo everything saved so far, then
// turned back into a plain failure outside it
class StopSaving extends Error {
  constructor(readonly reason: SaveFailure) {
    super(reason);
  }
}

// saves the results the advisor ticked from an uploaded result sheet, with
// an audit entry for each, the sheet's course codes and the confirmed
// layout, as one all-or-nothing save
export const saveSemesterResults: RouteHandler<ApiRoutes["saveSemesterResults"]> = async (input, { tools, session }) => {
  if (input.added.length + input.changed.length === 0) {
    return fail("nothing-to-save");
  }
  if (!resultsAuditMatches(input)) {
    return fail("audit-does-not-match");
  }

  try {
    return await tools.database.transaction(async (transaction) => {
      const access = await checkClassAccess(tools, session, input.cohortId, transaction);
      if (!access.ok) {
        return access;
      }
      const now = new Date();

      // every student must be in this class
      const studentIds = [...new Set([...input.added, ...input.changed].map((record) => record.studentId))];
      const inClass = await transaction
        .select({ id: studentsTable.id })
        .from(studentsTable)
        .where(and(eq(studentsTable.cohortId, input.cohortId), inArray(studentsTable.id, studentIds)));
      if (inClass.length !== studentIds.length) {
        throw new StopSaving("student-not-found");
      }

      if (input.added.length > 0) {
        await transaction.insert(semesterResultsTable).values(
          input.added.map((record) => ({
            id: record.recordId,
            studentId: record.studentId,
            cohortId: input.cohortId,
            semesterLookup: input.semesterLookup as LookupHash,
            encryptedResult: record.encryptedResult as EncryptedValue,
            addedBy: session.account.id,
            addedAt: now,
            updatedAt: now,
          })),
        );
      }

      // a change only applies to this student's record for this semester,
      // unchanged since the app read it
      for (const record of input.changed) {
        const [saved] = await transaction
          .select({ updatedAt: semesterResultsTable.updatedAt })
          .from(semesterResultsTable)
          .where(
            and(
              eq(semesterResultsTable.id, record.recordId),
              eq(semesterResultsTable.studentId, record.studentId),
              eq(semesterResultsTable.cohortId, input.cohortId),
              eq(semesterResultsTable.semesterLookup, input.semesterLookup as LookupHash),
            ),
          )
          .for("update");
        if (!saved) throw new StopSaving("record-not-found");
        if (saved.updatedAt.toISOString() !== record.expectedUpdatedAt) throw new StopSaving("changed-elsewhere");
        await transaction
          .update(semesterResultsTable)
          .set({ encryptedResult: record.encryptedResult as EncryptedValue, updatedAt: now })
          .where(eq(semesterResultsTable.id, record.recordId));
      }

      // course codes already in the course list keep their first details
      if (input.courses.length > 0) {
        await transaction
          .insert(coursesTable)
          .values(
            input.courses.map((course) => ({
              id: course.courseId,
              codeLookup: course.codeLookup as LookupHash,
              encryptedDetails: course.encryptedDetails as EncryptedValue,
              addedAt: now,
            })),
          )
          .onConflictDoNothing({ target: coursesTable.codeLookup });
      }

      // an edit by hand has no layout, and leaves the remembered one alone
      if (input.encryptedLayout) {
        const encryptedLayout = input.encryptedLayout as EncryptedValue;
        await transaction
          .insert(sheetLayoutsTable)
          .values({ cohortId: input.cohortId, encryptedLayout, updatedAt: now })
          .onConflictDoUpdate({ target: sheetLayoutsTable.cohortId, set: { encryptedLayout, updatedAt: now } });
      }

      await transaction.insert(auditLogTable).values(
        input.audit.map((entry) => ({
          id: entry.auditId,
          accountId: session.account.id,
          deviceId: session.device.id,
          happenedAt: now,
          action: entry.action,
          cohortId: input.cohortId,
          studentId: entry.studentId,
          encryptedDetails: entry.encryptedDetails as EncryptedValue,
        })),
      );

      const counts = { added: input.added.length, changed: input.changed.length };
      await recordActivity(
        tools,
        {
          accountId: session.account.id,
          deviceId: session.device.id,
          action: "results-saved",
          details: { cohortId: input.cohortId, added: String(counts.added), changed: String(counts.changed) },
        },
        transaction,
      );
      return succeed(counts);
    });
  } catch (error) {
    if (error instanceof StopSaving) {
      return fail(error.reason);
    }
    // the student already has results for this semester (saved meanwhile
    // from another computer, or sent twice)
    if (isDuplicateError(error)) {
      return fail("results-already-saved");
    }
    throw error;
  }
};
