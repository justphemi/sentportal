import type { EncryptedValue, LookupHash } from "@sentportal/crypto";
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";
import { cohortsTable } from "./cohorts-table";

// one row per student. reg number, name and email are one value encrypted
// by the app with the department key. the reg number lookup is unique
// across the whole department: a reg number is a student's id, so the same
// student can't be in two classes.
// a class with students can't be deleted (no cascade on the class id).
export const studentsTable = pgTable(
  "students",
  {
    id: text("id").primaryKey(),
    cohortId: text("cohort_id")
      .notNull()
      .references(() => cohortsTable.id),
    regNumberLookup: text("reg_number_lookup").$type<LookupHash>().notNull().unique(),
    encryptedDetails: text("encrypted_details").$type<EncryptedValue>().notNull(),
    addedAt: timestamp("added_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    addedBy: text("added_by")
      .notNull()
      .references(() => accountsTable.id),
    updatedAt: timestamp("updated_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  (table) => [index("students_by_class").on(table.cohortId)],
);

export type StudentRow = typeof studentsTable.$inferSelect;
