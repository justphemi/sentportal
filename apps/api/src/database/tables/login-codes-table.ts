import type { LookupHash, SecretHash } from "@sentportal/crypto";
import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// six digit codes sent by email. only a keyed hash of each code is kept.
// a code works once, for ten minutes, and allows five wrong tries.
export const loginCodesTable = pgTable(
  "login_codes",
  {
    id: text("id").primaryKey(),
    emailLookup: text("email_lookup").$type<LookupHash>().notNull(),
    codeHash: text("code_hash").$type<SecretHash>().notNull(),
    wrongAttempts: integer("wrong_attempts").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (table) => [index("login_codes_by_email").on(table.emailLookup, table.createdAt)],
);
