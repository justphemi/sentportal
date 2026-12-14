import type { Role } from "@sentportal/shared";

// the role of whoever this app is unlocked for, so the main process can
// skip work only the hod is allowed to do. the server still checks every
// request; this only saves asking it pointlessly.
let role: Role | null = null;

export function rememberRole(next: Role | null): void {
  role = next;
}

export function signedInRole(): Role | null {
  return role;
}
