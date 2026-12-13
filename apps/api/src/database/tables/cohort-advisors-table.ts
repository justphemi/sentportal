import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";
import { cohortsTable } from "./cohorts-table";

// which advisor looks after which class. both columns are unique, so a
// class has at most one advisor and an advisor has at most one class.
// the server uses this to decide which class's data an advisor may touch.
export const cohortAdvisorsTable = pgTable("cohort_advisors", {
  cohortId: text("cohort_id")
    .primaryKey()
    .references(() => cohortsTable.id, { onDelete: "cascade" }),
  accountId: text("account_id")
    .notNull()
    .unique()
    .references(() => accountsTable.id),
  assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  assignedBy: text("assigned_by")
    .notNull()
    .references(() => accountsTable.id),
});
