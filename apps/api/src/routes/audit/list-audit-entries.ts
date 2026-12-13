import { mostAuditEntries, succeed, type ApiRoutes, type AuditEntry } from "@sentportal/shared";
import { and, desc, eq, isNotNull, type SQL } from "drizzle-orm";
import { readAccount } from "../../access/account-details";
import { checkClassAccess } from "../../access/check-class-access";
import { accountsTable, type AccountRow } from "../../database/tables/accounts-table";
import { auditLogTable } from "../../database/tables/audit-log-table";
import type { RouteHandler } from "../../server/route-handler";

// changes newest first, with the name of whoever made each one. what
// changed and why stay encrypted for the app to read.
export const listAuditEntries: RouteHandler<ApiRoutes["listAuditEntries"]> = async (input, { tools, session }) => {
  let where: SQL | undefined;
  if (input.scope.kind === "class") {
    const access = await checkClassAccess(tools, session, input.scope.cohortId);
    if (!access.ok) {
      return access;
    }
    where = input.scope.studentId
      ? and(eq(auditLogTable.cohortId, input.scope.cohortId), eq(auditLogTable.studentId, input.scope.studentId))
      : eq(auditLogTable.cohortId, input.scope.cohortId);
  } else {
    where = isNotNull(auditLogTable.courseId);
  }

  const rows = await tools.database
    .select({ entry: auditLogTable, account: accountsTable })
    .from(auditLogTable)
    .innerJoin(accountsTable, eq(auditLogTable.accountId, accountsTable.id))
    .where(where)
    .orderBy(desc(auditLogTable.happenedAt))
    .limit(mostAuditEntries);

  // each person's name is decrypted once
  const names = new Map<string, string>();
  const nameOf = (account: AccountRow) => {
    const known = names.get(account.id);
    if (known) return known;
    const name = readAccount(tools.serverLocker, account)?.name ?? "Unreadable account";
    names.set(account.id, name);
    return name;
  };

  const entries = rows.map(
    ({ entry, account }): AuditEntry => ({
      auditId: entry.id,
      // only the api writes this column, always with one of these actions
      action: entry.action as AuditEntry["action"],
      studentId: entry.studentId,
      courseId: entry.courseId,
      happenedAt: entry.happenedAt.toISOString(),
      byName: nameOf(account),
      encryptedDetails: entry.encryptedDetails,
    }),
  );
  return succeed({ entries });
};
