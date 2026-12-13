import { fail, succeed, type Result } from "@sentportal/shared";
import type { ClassRow } from "../bridge/bridge-types";
import { isText } from "../ipc/handle-bridge-call";
import { loadOverview } from "../ipc/load-classes-overview";
import { loadClassRecords, type ClassRecords } from "./load-class-records";
import { loadCourses } from "./load-courses";

// one class this person can see, with its records
export async function loadOneClass(cohortId: unknown): Promise<Result<{ row: ClassRow; currentSession: string | null; class: ClassRecords }, string>> {
  if (!isText(cohortId, 100)) return fail("class-not-found");
  const [overview, courses] = await Promise.all([loadOverview(), loadCourses()]);
  if (!overview.ok) return overview;
  if (!courses.ok) return courses;
  const row = overview.value.classes.find((each) => each.id === cohortId);
  if (!row) return fail("class-not-found");
  const loaded = await loadClassRecords(row, courses.value);
  if (!loaded.ok) return loaded;
  return succeed({ row, currentSession: overview.value.currentSession, class: loaded.value });
}

