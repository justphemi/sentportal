import type { EncryptedValue, LookupHash } from "@sentportal/crypto";
import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";

// one row per class (cohort), named by the session its students entered in.
// the entry session is encrypted with the department key, so the server
// can't read it. the lookup hash lets the database refuse the same class twice.
export const cohortsTable = pgTable("cohorts", {
  id: text("id").primaryKey(),
  entrySessionLookup: text("entry_session_lookup").$type<LookupHash>().notNull().unique(),
  encryptedEntrySession: text("encrypted_entry_session").$type<EncryptedValue>().notNull(),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  addedBy: text("added_by")
    .notNull()
    .references(() => accountsTable.id),
});

export type CohortRow = typeof cohortsTable.$inferSelect;
