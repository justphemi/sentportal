import type { EmailMessage } from "./send-email";

// the email with a login code. plain text, short, nothing to click.
export function loginCodeEmail(to: string, code: string, minutesValid: number): EmailMessage {
  return {
    to,
    subject: `SENTPORTAL login code: ${code}`,
    text: [
      `Your SENTPORTAL login code is ${code}`,
      "",
      `It works once and expires in ${minutesValid} minutes.`,
      "If you didn't try to log in, you can ignore this email.",
    ].join("\n"),
  };
}
