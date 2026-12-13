import type { SecretHash } from "@sentportal/crypto";
import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";
import { devicesTable } from "./devices-table";

// a session is one login on one device. the app holds the token; the
// database holds only its keyed hash, so a database copy can't be used to
// log in. a session ends on log out, on expiry, or when its device is revoked.
export const sessionsTable = pgTable("sessions", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").$type<SecretHash>().notNull().unique(),
  accountId: text("account_id")
    .notNull()
    .references(() => accountsTable.id),
  deviceId: text("device_id")
    .notNull()
    .references(() => devicesTable.id),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export type SessionRow = typeof sessionsTable.$inferSelect;
