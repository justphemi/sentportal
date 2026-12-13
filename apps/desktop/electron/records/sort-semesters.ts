import type { Semester } from "@sentportal/shared";

// oldest first: by session, then first semester before second
export function semesterOrder(one: { session: string; semester: Semester }, two: { session: string; semester: Semester }): number {
  return one.session.localeCompare(two.session) || (one.semester === two.semester ? 0 : one.semester === "first" ? -1 : 1);
}
