import { fail, readSessionName, sessionAfter, succeed } from "@sentportal/shared";
import { callApi } from "../main/call-api";
import {
  encryptCurrentSession,
  encryptNewClass,
} from "../main/class-encryption";
import { heldDepartmentKey } from "../main/department-key-holder";
import { handleBridgeCall, isText } from "./handle-bridge-call";
import { fillClassesInSession } from "../main/fill-classes-in-session";
import { loadOverview } from "./load-classes-overview";

// the overview, after adding any of the five classes in session that are
// missing, so the hod's classes are always complete
async function completeOverview() {
  const overview = await loadOverview();
  if (!overview.ok) return overview;
  const filled = await fillClassesInSession(overview.value);
  if (!filled.ok) return filled;
  return filled.value > 0 ? loadOverview() : overview;
}

// the hod's classes and the current session
export function registerClassHandlers(): void {
  handleBridgeCall("classes.overview", completeOverview);

  handleBridgeCall("classes.add", async (typedSession: unknown) => {
    const entrySession = isText(typedSession, 20) ? readSessionName(typedSession) : null;
    if (!entrySession) {
      return fail("invalid-session");
    }
    const unlocked = heldDepartmentKey();
    if (!unlocked) {
      return fail("not-unlocked");
    }
    const reply = await callApi("addClass", encryptNewClass(unlocked.departmentKey, unlocked.locker, entrySession));
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("classes.remove", async (cohortId: unknown) => {
    if (!isText(cohortId, 100)) {
      return fail("class-not-found");
    }
    const reply = await callApi("removeClass", { cohortId });
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("classes.assignAdvisor", async (cohortId: unknown, advisorId: unknown) => {
    if (!isText(cohortId, 100) || (advisorId !== null && !isText(advisorId, 100))) {
      return fail("invalid-request");
    }
    const reply = await callApi("assignAdvisor", { cohortId, advisorId });
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("classes.setCurrentSession", async (typedSession: unknown, expectedVersion: unknown) => {
    const session = isText(typedSession, 20) ? readSessionName(typedSession) : null;
    if (!session) {
      return fail("invalid-session");
    }
    if (typeof expectedVersion !== "number" || !Number.isInteger(expectedVersion)) {
      return fail("invalid-request");
    }
    const unlocked = heldDepartmentKey();
    if (!unlocked) {
      return fail("not-unlocked");
    }
    const reply = await callApi("setCurrentSession", {
      encryptedCurrentSession: encryptCurrentSession(unlocked.locker, session),
      expectedSessionVersion: expectedVersion,
    });
    return reply.ok ? succeed(true) : reply;
  });

  // the next session is worked out from what is saved right now, not from
  // what the screen last showed, and the version makes sure nothing changed
  // in between. the new 100 level class is added in the same step.
  handleBridgeCall("classes.advanceSession", async (expectedVersion: unknown) => {
    if (typeof expectedVersion !== "number" || !Number.isInteger(expectedVersion)) {
      return fail("invalid-request");
    }
    const unlocked = heldDepartmentKey();
    if (!unlocked) {
      return fail("not-unlocked");
    }
    const overview = await loadOverview();
    if (!overview.ok) {
      return overview;
    }
    const current = overview.value.currentSession;
    if (!current) {
      return fail("session-not-set");
    }
    if (overview.value.sessionVersion !== expectedVersion) {
      return fail("changed-elsewhere");
    }

    const next = sessionAfter(current);
    const reply = await callApi("advanceSession", {
      encryptedCurrentSession: encryptCurrentSession(unlocked.locker, next),
      expectedSessionVersion: expectedVersion,
      newCohort: encryptNewClass(unlocked.departmentKey, unlocked.locker, next),
    });
    return reply.ok ? succeed(true) : reply;
  });
}
