import { succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { devicesTable } from "../../database/tables/devices-table";
import { sessionsTable } from "../../database/tables/sessions-table";
import type { RouteHandler } from "../../server/route-handler";

// the app calls this every minute while it's open. the last time we heard
// from a session tells us how long a visit lasted, even if the app crashed
// or the computer was switched off without logging out.
export const stillHere: RouteHandler<ApiRoutes["stillHere"]> = async (_input, { tools, session }) => {
  const now = new Date();
  await tools.database.update(sessionsTable).set({ lastSeenAt: now }).where(eq(sessionsTable.id, session.sessionId));
  await tools.database.update(devicesTable).set({ lastSeenAt: now }).where(eq(devicesTable.id, session.device.id));
  return succeed({ recorded: true });
};
