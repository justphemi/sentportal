import { eq } from "drizzle-orm";
import type { DatabaseTransaction } from "../../database/connect-database";
import { departmentTable } from "../../database/tables/department-table";
import type { ApiTools } from "../../server/api-tools";

// the key change under way, or null if there isn't one
export async function keyChangeUnderWay(database: ApiTools["database"] | DatabaseTransaction): Promise<number | null> {
  const [department] = await database
    .select({ changingToVersion: departmentTable.changingToVersion })
    .from(departmentTable)
    .where(eq(departmentTable.id, 1));
  return department?.changingToVersion ?? null;
}
