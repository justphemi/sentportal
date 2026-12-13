import { fail, sessionAfter, standingOf, startYearOf, succeed, type Result } from "@sentportal/shared";
import type { ClassesOverview, ClassRow } from "../bridge/bridge-types";
import { callApi } from "../main/call-api";
import { readCurrentSession, readEntrySession } from "../main/class-encryption";
import { heldDepartmentKey } from "../main/department-key-holder";

// fetches the classes and decrypts them here, with the department key.
// the levels are worked out from the entry and current sessions.
export async function loadOverview(): Promise<Result<ClassesOverview, string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) {
    return fail("not-unlocked");
  }
  const reply = await callApi("listClasses", {});
  if (!reply.ok) {
    return reply;
  }

  const currentSession = readCurrentSession(unlocked.locker, reply.value.encryptedCurrentSession);
  const classes = reply.value.cohorts.map((cohort): ClassRow => {
    const entrySession = readEntrySession(unlocked.locker, cohort.id, cohort.encryptedEntrySession);
    return {
      id: cohort.id,
      entrySession,
      standing: entrySession && currentSession ? standingOf(entrySession, currentSession) : null,
      advisorId: cohort.advisorId,
      advisorName: cohort.advisorName,
    };
  });

  // newest class first, which puts 100 level at the top; unreadable ones last
  const sortKey = (row: ClassRow) => (row.entrySession ? startYearOf(row.entrySession) : -Infinity);
  classes.sort((first, second) => sortKey(second) - sortKey(first));

  return succeed({
    currentSession,
    nextSession: currentSession ? sessionAfter(currentSession) : null,
    sessionVersion: reply.value.sessionVersion,
    classes,
  });
}
