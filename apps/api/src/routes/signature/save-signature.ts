import type { EncryptedValue } from "@sentportal/crypto";
import { succeed, type ApiRoutes } from "@sentportal/shared";
import { eq } from "drizzle-orm";
import { recordActivity } from "../../activity/record-activity";
import { departmentTable } from "../../database/tables/department-table";
import type { RouteHandler } from "../../server/route-handler";

// replaces the hod's signature image. transcripts already signed keep the
// signature they were signed with.
export const saveSignature: RouteHandler<ApiRoutes["saveSignature"]> = async (input, { tools, session }) =>
  tools.database.transaction(async (transaction) => {
    await transaction
      .update(departmentTable)
      .set({ encryptedSignature: input.encryptedSignature as EncryptedValue })
      .where(eq(departmentTable.id, 1));
    await recordActivity(tools, { accountId: session.account.id, deviceId: session.device.id, action: "signature-saved" }, transaction);
    return succeed({ saved: true as const });
  });
