import { fail, succeed, type Result, type RouteAccess } from "@sentportal/shared";
import type { LoggedInSession } from "../server/api-tools";

// checks a logged in session against what a route requires.
// (public routes never get here: they don't need a session at all.)
export function checkRouteAccess(
  access: Exclude<RouteAccess, "public">,
  session: LoggedInSession,
): Result<LoggedInSession, "device-not-approved" | "not-allowed"> {
  switch (access) {
    case "logged-in-any-device":
      return succeed(session);

    case "approved-device":
      return session.device.status === "approved" ? succeed(session) : fail("device-not-approved");

    case "hod-only":
      if (session.device.status !== "approved") {
        return fail("device-not-approved");
      }
      return session.account.role === "hod" ? succeed(session) : fail("not-allowed");
  }
}
