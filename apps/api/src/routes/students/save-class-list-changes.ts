import type { EncryptedValue, LookupHash } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes, type Result } from "@sentportal/shared";
import { and, eq } from "drizzle-orm";
import { checkClassAccess } from "../../access/check-class-access";
import { recordActivity } from "../../activity/record-activity";
import { isDuplicateError } from "../../database/is-duplicate-error";
import { isStillUsedError } from "../../database/is-still-used-error";
import { auditLogTable } from "../../database/tables/audit-log-table";
import { studentsTable } from "../../database/tables/students-table";
import type { RouteHandler } from "../../server/route-handler";
import { auditMatchesChanges } from "./audit-matches-changes";

type SaveFailure = "student-not-found" | "changed-elsewhere";

// thrown inside the transaction to undo everything saved so far, then
// turned back into a plain failure outside it
class StopSaving extends Error {
  constructor(readonly reason: SaveFailure) {
    super(reason);
  }
}

// saves the students the advisor ticked from an uploaded class list, with
// an audit entry for each, as one all-or-nothing save
export const saveClassListChanges: RouteHandler<ApiRoutes["saveClassListChanges"]> = async (input, { tools, session }) => {
  if (input.added.length + input.changed.length + input.removed.length === 0) {
    return fail("nothing-to-save");
  }
  if (!auditMatchesChanges(input)) {
    return fail("audit-does-not-match");
  }

  try {
    return await tools.database.transaction(async (transaction) => {
      const access = await checkClassAccess(tools, session, input.cohortId, transaction);
      if (!access.ok) {
        return access;
      }
      const now = new Date();

      // a change or removal only applies to a student in this class who
      // hasn't been changed since the app read them
      const stillAsRead = async (studentId: string, expectedUpdatedAt: string): Promise<Result<true, SaveFailure>> => {
        const [student] = await transaction
          .select({ updatedAt: studentsTable.updatedAt })
          .from(studentsTable)
          .where(and(eq(studentsTable.id, studentId), eq(studentsTable.cohortId, input.cohortId)))
          .for("update");
        if (!student) return fail("student-not-found");
        return student.updatedAt.toISOString() === expectedUpdatedAt ? succeed(true) : fail("changed-elsewhere");
      };

      if (input.added.length > 0) {
        await transaction.insert(studentsTable).values(
          input.added.map((student) => ({
            id: student.studentId,
            cohortId: input.cohortId,
            regNumberLookup: student.regNumberLookup as LookupHash,
            encryptedDetails: student.encryptedDetails as EncryptedValue,
            addedBy: session.account.id,
            addedAt: now,
            updatedAt: now,
          })),
        );
      }

      for (const student of input.changed) {
        const check = await stillAsRead(student.studentId, student.expectedUpdatedAt);
        if (!check.ok) throw new StopSaving(check.reason);
        await transaction
          .update(studentsTable)
          .set({ encryptedDetails: student.encryptedDetails as EncryptedValue, updatedAt: now })
          .where(eq(studentsTable.id, student.studentId));
      }

      for (const student of input.removed) {
        const check = await stillAsRead(student.studentId, student.expectedUpdatedAt);
        if (!check.ok) throw new StopSaving(check.reason);
        await transaction.delete(studentsTable).where(eq(studentsTable.id, student.studentId));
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

      const counts = { added: input.added.length, changed: input.changed.length, removed: input.removed.length };
      await recordActivity(
        tools,
        {
          accountId: session.account.id,
          deviceId: session.device.id,
          action: "class-list-saved",
          details: {
            cohortId: input.cohortId,
            added: String(counts.added),
            changed: String(counts.changed),
            removed: String(counts.removed),
          },
        },
        transaction,
      );
      return succeed(counts);
    });
  } catch (error) {
    if (error instanceof StopSaving) {
      return fail(error.reason);
    }
    // a reg number that already belongs to a student, here or in another class
    if (isDuplicateError(error)) {
      return fail("reg-number-taken");
    }
    // a student being removed who already has results
    if (isStillUsedError(error)) {
      return fail("student-has-results");
    }
    throw error;
  }
};
