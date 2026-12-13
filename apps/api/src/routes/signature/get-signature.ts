import { succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { departmentTable } from "../../database/tables/department-table";
import type { RouteHandler } from "../../server/route-handler";

// the hod's signature image, still encrypted
export const getSignature: RouteHandler<ApiRoutes["getSignature"]> = async (_input, { tools }) => {
  const [department] = await tools.database
    .select({ encryptedSignature: departmentTable.encryptedSignature })
    .from(departmentTable)
    .where(eq(departmentTable.id, 1));
  return succeed({ encryptedSignature: department?.encryptedSignature ?? null });
};
