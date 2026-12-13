import { succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { departmentTable } from "../../database/tables/department-table";
import { devicesTable } from "../../database/tables/devices-table";
import { sessionsTable } from "../../database/tables/sessions-table";
import type { RouteHandler } from "../../server/route-handler";

// tells the app who is logged in, whether this device is approved, and,
// once it is, hands over the department key sealed for this device
export const whoAmI: RouteHandler<ApiRoutes["whoAmI"]> = async (_input, { tools, session }) => {
  const [department] = await tools.database.select().from(departmentTable).limit(1);

  // the app asks this whenever it opens or comes back online, so it also
  // counts as "seen now" for the device list and the activity log
  const now = new Date();
  await tools.database.update(sessionsTable).set({ lastSeenAt: now }).where(eq(sessionsTable.id, session.sessionId));
  await tools.database.update(devicesTable).set({ lastSeenAt: now }).where(eq(devicesTable.id, session.device.id));
  const isApproved = session.device.status === "approved";

  return succeed({
    account: session.account,
    device: { id: session.device.id, status: session.device.status },
    departmentState: department ? "ready" : "needs-setup",
    sharedDepartmentKey: isApproved && department ? session.device.sharedDepartmentKey : null,
    keyVersion: department?.keyVersion ?? null,
    // only the hod's devices carry on a key change, so only they get the new key here
    keyChange:
      department?.changingToVersion != null
        ? {
            toVersion: department.changingToVersion,
            sharedNewKey: isApproved && session.account.role === "hod" ? session.device.pendingSharedKey : null,
          }
        : null,
  });
};
