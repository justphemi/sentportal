import {
  courseTitleFor,
  fail,
  readSessionName,
  sessionStartingIn,
  setCourseTitle,
  startYearOf,
  succeed,
  type SessionName,
} from "@sentportal/shared";
import { randomUUID } from "node:crypto";
import type { CourseList, CourseRow } from "../bridge/bridge-types";
import { auditLocation } from "../class-list/student-encryption";
import { loadHistory } from "../history/load-history";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { loadCourses } from "../records/load-courses";
import { encryptCourseDetails } from "../result-sheet/result-encryption";
import { handleBridgeCall, isText } from "./handle-bridge-call";
import { loadOverview } from "./load-classes-overview";

// a reason is one or two sentences; this is generous
const longestReason = 500;
const longestTitle = 200;

// the sessions a title can start from: from the oldest class's entry (or
// the oldest course) to the current session, newest first
function titleSessions(known: readonly (SessionName | null)[], current: SessionName | null): SessionName[] {
  const years = known.filter((session): session is SessionName => session !== null).map(startYearOf);
  if (current) years.push(startYearOf(current));
  if (years.length === 0) return [];
  const first = Math.min(...years);
  const last = current ? startYearOf(current) : Math.max(...years);
  return Array.from({ length: last - first + 1 }, (_, index) => sessionStartingIn(last - index));
}

// the course list: each code with its titles over the years
export function registerCourseHandlers(): void {
  handleBridgeCall("courses.list", async () => {
    const [overview, courses] = await Promise.all([loadOverview(), loadCourses()]);
    if (!overview.ok) return overview;
    if (!courses.ok) return courses;
    const labels = new Map<string, string>();
    const history = await loadHistory({ kind: "courses" }, labels);
    if (!history.ok) return history;

    const current = overview.value.currentSession;
    const rows = [...courses.value.values()]
      .map(
        ({ courseId, details }): CourseRow => ({
          courseId,
          code: details.code,
          firstSeenSession: details.firstSeenSession,
          firstSeenLevel: details.firstSeenLevel,
          titles: details.titles,
          currentTitle: current ? courseTitleFor(details, current) : null,
        }),
      )
      .sort((one, two) => one.code.localeCompare(two.code, "en", { numeric: true }));
    const oldest = [
      ...overview.value.classes.map((row) => row.entrySession),
      ...rows.map((row) => readSessionName(row.firstSeenSession)),
    ];
    const list: CourseList = { courses: rows, sessions: titleSessions(oldest, current), history: history.value };
    return succeed(list);
  });

  handleBridgeCall("courses.setTitle", async (courseId: unknown, title: unknown, fromSession: unknown, reason: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    if (!isText(reason, longestReason) || reason.trim() === "") return fail("reason-needed");
    if (!isText(title, longestTitle) || title.trim() === "") return fail("title-needed");
    const session = typeof fromSession === "string" ? readSessionName(fromSession) : null;
    if (!session) return fail("invalid-session");

    const courses = await loadCourses();
    if (!courses.ok) return courses;
    const saved = [...courses.value.values()].find((course) => course.courseId === courseId);
    if (!saved) return fail("course-not-found");
    const after = setCourseTitle(saved.details, title, session);
    if (JSON.stringify(after.titles) === JSON.stringify(saved.details.titles)) return fail("nothing-changed");

    const auditId = randomUUID();
    const reply = await callApi("saveCourse", {
      courseId: saved.courseId,
      encryptedDetails: encryptCourseDetails(unlocked.locker, saved.courseId, after),
      expectedUpdatedAt: saved.updatedAt,
      audit: {
        auditId,
        encryptedDetails: unlocked.locker.encryptJson({ reason: reason.trim(), before: saved.details, after }, auditLocation(auditId)),
      },
    });
    return reply.ok ? succeed(true) : reply;
  });
}
