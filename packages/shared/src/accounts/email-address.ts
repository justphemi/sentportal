import type { Branded } from "../branded";

// an email address that has been trimmed, lowercased and checked
export type EmailAddress = Branded<string, "EmailAddress">;

// deliberately simple: something@something.something, no spaces.
// the real check is whether the code arrives in that inbox.
const emailShape = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// cleans an email typed by a person. returns null if it can't be an email.
export function cleanEmailAddress(typed: string): EmailAddress | null {
  const cleaned = typed.trim().toLowerCase();
  if (cleaned.length > 254 || !emailShape.test(cleaned)) {
    return null;
  }
  return cleaned as EmailAddress;
}

// checks an email against the allowed domain setting.
// an empty setting means any domain is allowed.
export function isOnAllowedDomain(email: EmailAddress, allowedDomain: string): boolean {
  const domain = allowedDomain.trim().toLowerCase();
  return domain === "" || email.endsWith(`@${domain}`);
}
