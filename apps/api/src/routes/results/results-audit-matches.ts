import type { ApiRoutes, RouteInput } from "@sentportal/shared";

type SaveInput = RouteInput<ApiRoutes["saveSemesterResults"]>;

// every added or changed record must have exactly one audit entry for the
// same student and the same kind of change, and there must be no others
export function resultsAuditMatches(input: SaveInput): boolean {
  const expected = [
    ...input.added.map((record) => `results-added:${record.studentId}`),
    ...input.changed.map((record) => `results-changed:${record.studentId}`),
  ].sort();
  const recorded = input.audit.map((entry) => `${entry.action}:${entry.studentId}`).sort();
  return expected.length === recorded.length && expected.every((key, index) => key === recorded[index]);
}
