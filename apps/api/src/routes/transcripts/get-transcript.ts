import { succeed, type ApiRoutes } from "@sentportal/shared";
import type { RouteHandler } from "../../server/route-handler";
import { describeTranscripts } from "./describe-transcripts";
import { loadTranscript } from "./load-transcript";

// one transcript, e.g. opened from a link in an email
export const getTranscript: RouteHandler<ApiRoutes["getTranscript"]> = async (input, { tools, session }) => {
  const row = await loadTranscript(tools, session, input.transcriptId);
  if (!row.ok) {
    return row;
  }
  const [transcript] = await describeTranscripts(tools, [row.value]);
  if (!transcript) {
    throw new Error("transcript wasn't described");
  }
  return succeed({ transcript });
};
