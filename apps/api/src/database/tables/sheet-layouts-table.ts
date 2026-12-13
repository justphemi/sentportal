import type { EncryptedValue } from "@sentportal/crypto";
import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { cohortsTable } from "./cohorts-table";

// the result sheet layout each class last confirmed, so the next upload
// starts from it. encrypted by the app with the department key, since
// column titles can say things about the class.
export const sheetLayoutsTable = pgTable("sheet_layouts", {
  cohortId: text("cohort_id")
    .primaryKey()
    .references(() => cohortsTable.id, { onDelete: "cascade" }),
  encryptedLayout: text("encrypted_layout").$type<EncryptedValue>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
