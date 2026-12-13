import type { ApiRoutes, RouteInput } from "@sentportal/shared";

type SaveInput = RouteInput<ApiRoutes["saveClassListChanges"]>;

// every change must have exactly one audit entry for the same student and
// the same kind of change, and there must be no other entries. the server
// can't read the reasons, but it can make sure no change goes unrecorded.
export function auditMatchesChanges(input: SaveInput): boolean {
  const expected = [
    ...input.added.map((change) => `student-added:${change.studentId}`),
    ...input.changed.map((change) => `student-changed:${change.studentId}`),
    ...input.removed.map((change) => `student-removed:${change.studentId}`),
  ].sort();
  const recorded = input.audit.map((entry) => `${entry.action}:${entry.studentId}`).sort();
  return expected.length === recorded.length && expected.every((key, index) => key === recorded[index]);
}
