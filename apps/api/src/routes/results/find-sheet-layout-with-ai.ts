import { succeed, type ApiRoutes } from "@sentportal/shared";
import { recordActivity } from "../../activity/record-activity";
import type { RouteHandler } from "../../server/route-handler";

// passes a result sheet's title rows to the ai and returns its guess.
// the app only sends rows above the first student; the server keeps none
// of it, and only records that the ai was asked.
export const findSheetLayoutWithAi: RouteHandler<ApiRoutes["findSheetLayoutWithAi"]> = async (input, { tools, session }) => {
  const answer = await tools.findLayoutWithAi(input.titleRows);
  if (!answer.ok) {
    return answer;
  }
  await recordActivity(tools, {
    accountId: session.account.id,
    deviceId: session.device.id,
    action: "layout-asked-of-ai",
    details: {},
  });
  return succeed({ columns: answer.value });
};
