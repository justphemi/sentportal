import type { EncryptedValue } from "@sentportal/crypto";
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";

// everything each person does in the app, one row per action.
// rows are only ever added, never changed or removed.
//
// details are encrypted. actions the server sees itself (logins, device
// approvals) are encrypted with the server key. actions only the app sees
// (viewing a student) are encrypted by the app with the department key.
export const activityLogTable = pgTable(
  "activity_log",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").references(() => accountsTable.id),
    deviceId: text("device_id"),
    happenedAt: timestamp("happened_at", { withTimezone: true }).notNull().defaultNow(),
    action: text("action").notNull(),
    encryptedDetails: text("encrypted_details").$type<EncryptedValue>(),
    detailsKey: text("details_key", { enum: ["server", "department"] }),
  },
  (table) => [index("activity_by_account").on(table.accountId, table.happenedAt)],
);
