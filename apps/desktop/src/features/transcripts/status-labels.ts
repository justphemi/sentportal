import type { TranscriptStatus } from "@sentportal/shared";

export const statusLabels: Readonly<Record<TranscriptStatus, string>> = {
  draft: "Draft",
  "awaiting-signature": "Waiting for signature",
  signed: "Signed",
  sent: "Sent to the student",
};
