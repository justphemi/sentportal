import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import { departmentTable } from "../../database/tables/department-table";
import type { RouteHandler } from "../../server/route-handler";

// gives the hod's new device the department key locked with the recovery
// code. it is useless without the printed code, which the server never sees.
export const getRecoveryLockedKey: RouteHandler<ApiRoutes["getRecoveryLockedKey"]> = async (_input, { tools, session }) => {
  if (session.account.role !== "hod") {
    return fail("only-the-hod");
  }
  const [department] = await tools.database.select().from(departmentTable).limit(1);
  if (!department) {
    return fail("not-set-up");
  }
  return succeed({ recoveryLockedKey: department.recoveryLockedKey });
};
