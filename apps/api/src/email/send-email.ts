import { Resend } from "resend";

export type EmailAttachment = {
  readonly filename: string;
  readonly content: Buffer;
};

export type EmailMessage = {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly attachments?: readonly EmailAttachment[];
};

// sends one email. resolves to true if it was accepted for delivery.
export type EmailSender = (message: EmailMessage) => Promise<boolean>;

// sends through resend when an api key is set. without one (development),
// the email is printed in the api's terminal instead, so login codes can
// be read there.
export function createEmailSender(resendApiKey: string | null, from: string): EmailSender {
  if (!resendApiKey) {
    return async (message) => {
      const attached = (message.attachments ?? []).map((attachment) => `attached: ${attachment.filename} (${attachment.content.length} bytes)\n`).join("");
      console.log(`\n[email not sent, development mode]\nto: ${message.to}\nsubject: ${message.subject}\n${message.text}\n${attached}`);
      return true;
    };
  }

  const resend = new Resend(resendApiKey);
  return async (message) => {
    const { error } = await resend.emails.send({
      from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.attachments ? { attachments: message.attachments.map(({ filename, content }) => ({ filename, content })) } : {}),
    });
    if (error) {
      // the reason goes to the server log only, never to the person logging in
      console.error("email could not be sent:", error.message);
      return false;
    }
    return true;
  };
}
