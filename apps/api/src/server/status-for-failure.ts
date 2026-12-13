import type { CommonFailure } from "@sentportal/shared";

// the http status sent with each kind of failure. the app reads the json
// body either way; the status just makes the server's logs easy to scan.
export function statusForFailure(reason: string): 400 | 401 | 403 | 409 | 429 | 500 {
  const statuses: Partial<Record<CommonFailure | "too-many-requests" | "too-many-attempts", 401 | 403 | 409 | 429 | 500>> = {
    "not-logged-in": 401,
    "account-deactivated": 403,
    "device-not-approved": 403,
    "not-allowed": 403,
    "too-many-requests": 429,
    "too-many-attempts": 429,
    "server-error": 500,
    "key-being-changed": 409,
    "key-changed": 409,
  };
  return statuses[reason as keyof typeof statuses] ?? 400;
}
