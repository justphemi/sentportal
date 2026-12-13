import { apiRoutes, fail, succeed, type Result } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { departmentTable } from "../database/tables/department-table";
import type { ApiTools } from "./api-tools";

// while the hod changes the department key, only these still work: the
// app checking who it is, logging out, and the change itself
const allowedWhileChanging = new Set<string>([
  apiRoutes.whoAmI.path,
  apiRoutes.stillHere.path,
  apiRoutes.logOut.path,
  apiRoutes.startKeyChange.path,
  apiRoutes.readForKeyChange.path,
  apiRoutes.writeForKeyChange.path,
  apiRoutes.finishKeyChange.path,
]);

// checks the department key isn't being changed, and that the app is
// using the current key. the app sends the key version it holds; a stale
// one means it would save values the other devices can no longer read.
export async function checkKeyState(tools: ApiTools, path: string, heldVersion: string | undefined): Promise<Result<null, "key-being-changed" | "key-changed">> {
  if (allowedWhileChanging.has(path)) return succeed(null);
  const [department] = await tools.database
    .select({ keyVersion: departmentTable.keyVersion, changingToVersion: departmentTable.changingToVersion })
    .from(departmentTable)
    .where(eq(departmentTable.id, 1));
  if (!department) return succeed(null);
  if (department.changingToVersion !== null) return fail("key-being-changed");
  if (heldVersion !== undefined && heldVersion !== String(department.keyVersion)) return fail("key-changed");
  return succeed(null);
}
