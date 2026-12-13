import { fail, succeed, type ApiRoutes } from "@sentportal/shared";
import type { RouteHandler } from "../../server/route-handler";
import { loadTranscript } from "./load-transcript";

// the signed pdf, still encrypted, for saving or sending
export const getSignedPdf: RouteHandler<ApiRoutes["getSignedPdf"]> = async (input, { tools, session }) => {
  const row = await loadTranscript(tools, session, input.transcriptId);
  if (!row.ok) {
    return row;
  }
  return row.value.encryptedSignedPdf ? succeed({ encryptedSignedPdf: row.value.encryptedSignedPdf }) : fail("not-signed");
};
