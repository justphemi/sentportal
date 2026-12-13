import type { EncryptedValue, LookupHash } from "@sentportal/crypto";
import { index, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";
import { cohortsTable } from "./cohorts-table";
import { studentsTable } from "./students-table";

// one row per student per semester. the results (grades, gpa, cgpa) are one
// value encrypted by the app with the department key. the semester lookup
// is a hash of the session and semester, so a student can't have two
// records for the same semester, but the server can't tell which it is.
// a student with results can't be deleted (no cascade on the student id).
export const semesterResultsTable = pgTable(
  "semester_results",
  {
    id: text("id").primaryKey(),
    studentId: text("student_id")
      .notNull()
      .references(() => studentsTable.id),
    cohortId: text("cohort_id")
      .notNull()
      .references(() => cohortsTable.id),
    semesterLookup: text("semester_lookup").$type<LookupHash>().notNull(),
    encryptedResult: text("encrypted_result").$type<EncryptedValue>().notNull(),
    addedAt: timestamp("added_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    addedBy: text("added_by")
      .notNull()
      .references(() => accountsTable.id),
    updatedAt: timestamp("updated_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [
    unique("one_record_per_semester").on(table.studentId, table.semesterLookup),
    index("results_by_class_and_semester").on(table.cohortId, table.semesterLookup),
  ],
);
