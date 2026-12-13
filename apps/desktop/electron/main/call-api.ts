import {
  apiRoutes,
  fail,
  readApiReply,
  type ApiRoutes,
  type Result,
  type RouteFailure,
  type RouteInput,
  type RouteName,
  type RouteOutput,
} from "@sentportal/shared";
import { apiAddress } from "./app-config";
import { heldDepartmentKey } from "./department-key-holder";
import { forgetSession, readSessionToken } from "./saved-session";

// neon may take a few seconds to wake after a quiet spell, so be patient,
// but not forever
const timeoutInMilliseconds = 20_000;

// told when the server says the department key changed under this app,
// so the app opens the new key before the next save
let keyChangedListener: (() => void) | null = null;
export function whenKeyChanged(listener: () => void): void {
  keyChangedListener = listener;
}

// calls one api route by name, with this computer's session token.
// every reply is checked against the shared contract before it's trusted.
// a network problem comes back as "no-connection", never as a crash.
export async function callApi<Name extends RouteName>(
  name: Name,
  input: RouteInput<ApiRoutes[Name]>,
): Promise<Result<RouteOutput<ApiRoutes[Name]>, RouteFailure<ApiRoutes[Name]>>> {
  const route = apiRoutes[name];
  const sessionToken = await readSessionToken();
  // the key version this app holds, so the server can refuse values saved
  // with a key that was changed since
  const keyVersion = heldDepartmentKey()?.keyVersion;

  let response: Response;
  try {
    response = await fetch(`${apiAddress()}${route.path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(sessionToken ? { authorization: `Bearer ${sessionToken}` } : {}),
        ...(keyVersion !== undefined ? { "x-key-version": String(keyVersion) } : {}),
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(timeoutInMilliseconds),
    });
  } catch {
    return fail("no-connection");
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return fail("server-error");
  }

  const reply = readApiReply(route, body);

  // the server ended this session (logged out elsewhere, expired, revoked):
  // forget it here too, so the app goes back to the login screen
  if (!reply.ok && (reply.reason === "not-logged-in" || reply.reason === "account-deactivated")) {
    await forgetSession();
  }
  if (!reply.ok && reply.reason === "key-changed") {
    keyChangedListener?.();
  }
  return reply;
}
