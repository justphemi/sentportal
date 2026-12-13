import { succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { sessionsTable } from "../../database/tables/sessions-table";
import type { RouteHandler } from "../../server/route-handler";

// ends this session. the token stops working immediately.
export const logOut: RouteHandler<ApiRoutes["logOut"]> = async (_input, { tools, session }) => {
  await tools.database.update(sessionsTable).set({ endedAt: new Date() }).where(eq(sessionsTable.id, session.sessionId));
  await recordActivity(tools, { accountId: session.account.id, deviceId: session.device.id, action: "logged-out" });
  return succeed({ loggedOut: true });
};
