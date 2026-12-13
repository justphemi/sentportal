import { fail, succeed, type ApiRoutes, type KeyChangeRow } from "@sentportal/shared";
import { sql } from "drizzle-orm";
import type { RouteHandler } from "../../server/route-handler";
import { keyChangeColumns } from "./key-change-columns";
import { keyChangeUnderWay } from "./key-change-state";

// one page of a table's encrypted values, in id order, for the hod's app
// to encrypt again. the server can't read any of it.
export const readForKeyChange: RouteHandler<ApiRoutes["readForKeyChange"]> = async (input, { tools }) => {
  if ((await keyChangeUnderWay(tools.database)) === null) return fail("not-changing");

  const columns = keyChangeColumns[input.table];
  const id = sql`${sql.identifier(columns.idColumn)}::text`;
  const fieldNames = Object.keys(columns.fields);
  const selected = sql.join(
    [
      sql`${id} as "id"`,
      ...fieldNames.map((field, index) => sql`${sql.identifier(columns.fields[field] ?? "")} as ${sql.identifier(`value_${index}`)}`),
      columns.lookupColumn ? sql`${sql.identifier(columns.lookupColumn)} as "lookup"` : sql`null as "lookup"`,
    ],
    sql`, `,
  );
  const after = input.afterId === null ? sql`true` : sql`${id} > ${input.afterId}`;
  const result = await tools.database.execute<Record<string, string | null>>(
    sql`select ${selected} from ${sql.identifier(input.table)} where ${after} order by ${id} limit ${columns.pageSize + 1}`,
  );

  const rows: KeyChangeRow[] = result.rows.slice(0, columns.pageSize).map((row) => ({
    id: String(row["id"]),
    values: Object.fromEntries(fieldNames.map((field, index) => [field, row[`value_${index}`] ?? null])),
    lookup: row["lookup"] ?? null,
  }));
  const hasMore = result.rows.length > columns.pageSize;
  return succeed({ rows, nextAfterId: hasMore ? (rows.at(-1)?.id ?? null) : null });
};
