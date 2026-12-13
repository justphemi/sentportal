import { fail, succeed, type ApiRoutes, type Result, type RouteInput } from "@sentportal/shared";
import type { HistoryLine } from "../bridge/bridge-types";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { describeAuditEntry } from "./describe-audit-entry";

// audit entries for a class, a student or the course list, decrypted and
// described. an entry that can't be read is still listed, never hidden.
export async function loadHistory(
  scope: RouteInput<ApiRoutes["listAuditEntries"]>["scope"],
  labels: ReadonlyMap<string, string>,
): Promise<Result<HistoryLine[], string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) return fail("not-unlocked");
  const reply = await callApi("listAuditEntries", { scope });
  if (!reply.ok) return reply;
  return succeed(
    reply.value.entries.map(
      (entry): HistoryLine =>
        describeAuditEntry(unlocked.locker, entry, labels) ?? {
          auditId: entry.auditId,
          happenedAt: entry.happenedAt,
          byName: entry.byName,
          studentId: entry.studentId,
          what: "A change that can't be read",
          source: "hand",
          reason: "",
          about: "",
          changes: [],
        },
    ),
  );
}
