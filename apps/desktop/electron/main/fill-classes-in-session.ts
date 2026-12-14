import { classesInSession, succeed, type Result } from "@sentportal/shared";
import type { ClassesOverview } from "../bridge/bridge-types";
import { callApi } from "./call-api";
import { encryptNewClass } from "./class-encryption";
import { heldDepartmentKey } from "./department-key-holder";
import { signedInRole } from "./signed-in-role";

// makes sure the five classes studying in the current session exist, so
// the hod never has to add them. only the hod can add classes; for anyone
// else this does nothing. a class added at the same moment on another
// computer is simply already there.
export async function fillClassesInSession(overview: ClassesOverview): Promise<Result<number, string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked || !overview.currentSession || signedInRole() !== "hod") return succeed(0);

  const existing = new Set(overview.classes.map((row) => row.entrySession));
  const missing = classesInSession(overview.currentSession).filter((session) => !existing.has(session));
  let added = 0;
  for (const session of missing) {
    const reply = await callApi("addClass", encryptNewClass(unlocked.departmentKey, unlocked.locker, session));
    if (reply.ok) added += 1;
    else if (reply.reason !== "class-exists") return reply;
  }
  return succeed(added);
}
