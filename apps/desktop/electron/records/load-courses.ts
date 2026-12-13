import { fail, succeed, type CourseDetails, type Result } from "@sentportal/shared";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { readStoredCourse } from "../result-sheet/result-encryption";

export type SavedCourse = { readonly courseId: string; readonly details: CourseDetails; readonly updatedAt: string };

// the whole course list, decrypted here, by course code
export async function loadCourses(): Promise<Result<Map<string, SavedCourse>, string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) return fail("not-unlocked");
  const reply = await callApi("listCourses", {});
  if (!reply.ok) return reply;
  const courses = new Map<string, SavedCourse>();
  for (const stored of reply.value.courses) {
    const course = readStoredCourse(unlocked.locker, stored);
    if (!course) return fail("unreadable-course");
    courses.set(course.details.code, course);
  }
  return succeed(courses);
}
