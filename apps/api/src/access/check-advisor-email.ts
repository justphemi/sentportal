import { cleanEmailAddress, fail, isOnAllowedDomain, succeed, type EmailAddress, type Result } from "@sentportal/shared";
import type { ApiTools } from "../server/api-tools";

// checks an email the hod typed for an advisor: that it is an email, and
// that it is on the department's allowed domain, if one is set
export function checkAdvisorEmail(
  tools: ApiTools,
  typed: string,
): Result<EmailAddress, "invalid-email" | "email-not-allowed"> {
  const email = cleanEmailAddress(typed);
  if (!email) {
    return fail("invalid-email");
  }
  if (!isOnAllowedDomain(email, tools.settings.allowedEmailDomain)) {
    return fail("email-not-allowed");
  }
  return succeed(email);
}
