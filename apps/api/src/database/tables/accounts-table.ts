import type { EncryptedValue, LookupHash } from "@sentportal/crypto";
import { sql } from "drizzle-orm";
import { boolean, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

// the hod and the class advisors.
// email and name are encrypted with the server key, because the api has to
// read the email to send login codes. the email lookup is a keyed hash, so
// an account can be found by email without storing the email in readable form.
export const accountsTable = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    emailLookup: text("email_lookup").$type<LookupHash>().notNull().unique(),
    encryptedEmail: text("encrypted_email").$type<EncryptedValue>().notNull(),
    encryptedName: text("encrypted_name").$type<EncryptedValue>().notNull(),
    role: text("role", { enum: ["hod", "advisor"] }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // the database itself makes sure there can only ever be one hod
    uniqueIndex("only_one_hod").on(table.role).where(sql`${table.role} = 'hod'`),
  ],
);

export type AccountRow = typeof accountsTable.$inferSelect;
