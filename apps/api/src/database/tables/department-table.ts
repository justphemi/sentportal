import type { EncryptedValue, RecoveryLockedKey, SecretHash } from "@sentportal/crypto";
import { check, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { accountsTable } from "./accounts-table";

// one single row, created when the hod sets up the department.
// it holds the department key locked with the recovery code (the server
// can't open it) and a hash of the recovery proof.
export const departmentTable = pgTable(
  "department",
  {
    // always 1: the check below stops a second row from ever existing
    id: integer("id").primaryKey(),
    keyVersion: integer("key_version").notNull(),
    recoveryLockedKey: text("recovery_locked_key").$type<RecoveryLockedKey>().notNull(),
    recoveryProofHash: text("recovery_proof_hash").$type<SecretHash>().notNull(),
    setUpAt: timestamp("set_up_at", { withTimezone: true }).notNull().defaultNow(),
    setUpBy: text("set_up_by")
      .notNull()
      .references(() => accountsTable.id),
    // the current session, e.g. 2025/2026, encrypted with the department key.
    // empty until the hod first sets it.
    encryptedCurrentSession: text("encrypted_current_session").$type<EncryptedValue>(),
    // goes up by one on every change, so two changes made at the same time
    // can't both be saved
    sessionVersion: integer("session_version").notNull().default(0),
    // the hod's signature image, encrypted with the department key. empty
    // until the hod first saves one.
    encryptedSignature: text("encrypted_signature").$type<EncryptedValue>(),
    // set while the hod's app is changing the department key to this
    // version. every other request is refused until it is done.
    changingToVersion: integer("changing_to_version"),
  },
  (table) => [check("single_department_row", sql`${table.id} = 1`)],
);

export type DepartmentRow = typeof departmentTable.$inferSelect;
