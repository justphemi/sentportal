import type { DevicePublicKey, EncryptedValue, SharedDepartmentKey } from "@sentportal/crypto";
import { pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";

// every computer someone has logged in from.
// a device is identified by its public key; the private key never leaves it.
// once approved, it holds the department key sealed for that device only.
export const devicesTable = pgTable(
  "devices",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => accountsTable.id),
    publicKey: text("public_key").$type<DevicePublicKey>().notNull(),
    encryptedName: text("encrypted_name").$type<EncryptedValue>().notNull(),
    encryptedPlatform: text("encrypted_platform").$type<EncryptedValue>().notNull(),
    status: text("status", { enum: ["waiting", "approved", "rejected", "revoked"] }).notNull(),
    // only set once approved; the server can't open it
    sharedDepartmentKey: text("shared_department_key").$type<SharedDepartmentKey>(),
    // the next department key sealed for this device, while the hod is
    // changing it. it replaces the one above when the change is finished.
    pendingSharedKey: text("pending_shared_key").$type<SharedDepartmentKey>(),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by").references(() => accountsTable.id),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  },
  (table) => [unique("one_device_per_key_per_account").on(table.accountId, table.publicKey)],
);

export type DeviceRow = typeof devicesTable.$inferSelect;
