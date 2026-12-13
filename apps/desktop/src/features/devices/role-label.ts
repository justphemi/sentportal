import type { Role } from "@sentportal/shared";

// how each role is written on screen
export function roleLabel(role: Role): string {
  return role === "hod" ? "HOD" : "Class advisor";
}
