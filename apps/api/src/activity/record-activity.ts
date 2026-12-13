import { randomUUID } from "node:crypto";
import { activityLogTable } from "../database/tables/activity-log-table";
import type { DatabaseTransaction } from "../database/connect-database";
import type { ApiTools } from "../server/api-tools";

// actions the server records by itself. actions only the app can see
// (like viewing a student) will be recorded by the app later.
export type ServerAction =
  | "logged-in"
  | "logged-out"
  | "login-code-sent"
  | "login-code-wrong"
  | "device-requested"
  | "department-set-up"
  | "device-recovered"
  | "device-approved"
  | "device-rejected"
  | "device-revoked"
  | "advisor-added"
  | "advisor-changed"
  | "advisor-deactivated"
  | "advisor-reactivated"
  | "class-added"
  | "class-removed"
  | "advisor-assigned"
  | "advisor-unassigned"
  | "current-session-set"
  | "session-advanced"
  | "class-list-saved"
  | "results-saved"
  | "layout-asked-of-ai"
  | "course-changed"
  | "transcript-made"
  | "transcript-submitted"
  | "transcript-returned"
  | "transcript-signed"
  | "transcript-sent"
  | "key-change-started"
  | "key-changed"
  | "signature-saved";

export type ActivityEntry = {
  readonly accountId: string | null;
  readonly deviceId: string | null;
  readonly action: ServerAction;
  // anything useful for the hod to see later, e.g. which device was approved
  readonly details?: Record<string, string>;
};

// adds one line to the activity log, with its details encrypted.
// pass a transaction to make the log line part of the same save.
export async function recordActivity(
  tools: ApiTools,
  entry: ActivityEntry,
  transaction?: DatabaseTransaction,
): Promise<void> {
  const id = randomUUID();
  const encryptedDetails = entry.details
    ? tools.serverLocker.encryptJson(entry.details, { table: "activity_log", rowId: id, field: "details" })
    : null;

  await (transaction ?? tools.database).insert(activityLogTable).values({
    id,
    accountId: entry.accountId,
    deviceId: entry.deviceId,
    action: entry.action,
    encryptedDetails,
    detailsKey: entry.details ? "server" : null,
  });
}
