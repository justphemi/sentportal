// reasons any request can fail, whatever the route.
// each route adds its own reasons on top of these.
export const commonFailures = [
  // the request body didn't match the route's schema
  "invalid-request",
  // no session, or the session expired
  "not-logged-in",
  // the account was deactivated by the hod
  "account-deactivated",
  // this device hasn't been approved, or was revoked
  "device-not-approved",
  // logged in, but this role can't do this
  "not-allowed",
  // something went wrong on the server
  "server-error",
  // the app couldn't reach the server at all
  "no-connection",
  // the hod is changing the department key; everything else waits
  "key-being-changed",
  // the department key was changed since this app opened it
  "key-changed",
] as const;

export type CommonFailure = (typeof commonFailures)[number];

// the plain message shown to a person for each common failure
export const commonFailureMessages: Record<CommonFailure, string> = {
  "invalid-request": "Something in the request wasn't right. Please try again.",
  "not-logged-in": "Your session has ended. Please log in again.",
  "account-deactivated": "This account has been deactivated.",
  "device-not-approved": "This device hasn't been approved.",
  "not-allowed": "You don't have access to this.",
  "server-error": "Something went wrong on the server. Please try again.",
  "no-connection": "Can't reach the server. Check your internet connection.",
  "key-being-changed": "The HOD is changing the department key. Try again in a minute.",
  "key-changed": "The department key was just changed, so this wasn't saved. Try again.",
};
