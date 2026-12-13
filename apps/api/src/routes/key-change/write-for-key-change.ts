import { readKeyVersion, type EncryptedValue } from "@sentportal/crypto";
import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { sql } from "drizzle-orm";
import type { RouteHandler } from "../../server/route-handler";
import { keyChangeColumns } from "./key-change-columns";
import { keyChangeUnderWay } from "./key-change-state";

// saves values the hod's app encrypted again with the new key. each one is
// checked to carry the new key's version first, so a value can't be put
// back on the old key by mistake. empty values are left as they are.
export const writeForKeyChange: RouteHandler<ApiRoutes["writeForKeyChange"]> = async (input, { tools }) =>
  tools.database.transaction(async (transaction) => {
    const toVersion = await keyChangeUnderWay(transaction);
    if (toVersion === null) return fail("not-changing");

    const columns = keyChangeColumns[input.table];
    for (const row of input.rows) {
      const updates = [];
      for (const [field, value] of Object.entries(row.values)) {
        const column = columns.fields[field];
        if (!column) return fail("unknown-field");
        if (value === null) continue;
        if (readKeyVersion(value as EncryptedValue) !== toVersion) return fail("not-the-new-key");
        updates.push(sql`${sql.identifier(column)} = ${value}`);
      }
      if (columns.lookupColumn && row.lookup) updates.push(sql`${sql.identifier(columns.lookupColumn)} = ${row.lookup}`);
      if (updates.length === 0) continue;
      await transaction.execute(
        sql`update ${sql.identifier(input.table)} set ${sql.join(updates, sql`, `)} where ${sql.identifier(columns.idColumn)}::text = ${row.id}`,
      );
    }
    return succeed({ written: input.rows.length });
  });
