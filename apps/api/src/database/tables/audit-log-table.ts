import type { EncryptedValue } from "@sentportal/crypto";
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";
import { cohortsTable } from "./cohorts-table";

// every change to department data, with the reason for it. rows are only
// ever added. the details (reason, before, after) are encrypted by the app
// with the department key; the server sees only who, when, which class,
// which student and what kind of change.
// the student id is not a foreign key, so the history of a removed
// student is kept. changes to the course list have a course id and no
// class or student.
export const auditLogTable = pgTable(
  "audit_log",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => accountsTable.id),
    deviceId: text("device_id").notNull(),
    happenedAt: timestamp("happened_at", { withTimezone: true }).notNull().defaultNow(),
    action: text("action").notNull(),
    cohortId: text("cohort_id").references(() => cohortsTable.id),
    studentId: text("student_id"),
    courseId: text("course_id"),
    encryptedDetails: text("encrypted_details").$type<EncryptedValue>().notNull(),
  },
  (table) => [index("audit_by_class").on(table.cohortId, table.happenedAt), index("audit_by_student").on(table.studentId), index("audit_by_course").on(table.courseId, table.happenedAt)],
);
