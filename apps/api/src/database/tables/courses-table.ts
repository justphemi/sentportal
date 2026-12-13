import type { EncryptedValue, LookupHash } from "@sentportal/crypto";
import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

// the course list: one row per course code the department's result sheets
// have had. the code and where it was first seen are encrypted by the app
// with the department key, with the titles the course has had; the code
// lookup keeps each code to one row.
export const coursesTable = pgTable("courses", {
  id: text("id").primaryKey(),
  codeLookup: text("code_lookup").$type<LookupHash>().notNull().unique(),
  encryptedDetails: text("encrypted_details").$type<EncryptedValue>().notNull(),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
});
