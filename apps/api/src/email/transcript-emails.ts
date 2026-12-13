import type { EmailMessage } from "./send-email";

// emails about transcripts. the ones to staff hold no student details:
// only a link that opens the app on the transcript.

const openLink = (transcriptId: string) => `sentportal://transcripts/${transcriptId}`;

export function transcriptWaitingEmail(to: string, transcriptId: string): EmailMessage {
  return {
    to,
    subject: "SENTPORTAL: a transcript is waiting for your signature",
    text: [
      "A transcript has been submitted for your signature.",
      "",
      `Open it in SENTPORTAL: ${openLink(transcriptId)}`,
      "",
      "If the link doesn't open the app, open SENTPORTAL and go to Transcripts.",
    ].join("\n"),
  };
}

export function transcriptReturnedEmail(to: string, transcriptId: string): EmailMessage {
  return {
    to,
    subject: "SENTPORTAL: a transcript was returned to you",
    text: [
      "The HOD returned a transcript you submitted, with a comment.",
      "",
      `Open it in SENTPORTAL: ${openLink(transcriptId)}`,
      "",
      "If the link doesn't open the app, open SENTPORTAL and go to Transcripts.",
    ].join("\n"),
  };
}

// the signed transcript, to the student
export function transcriptForStudentEmail(to: string, serial: string, verifyAddress: string, pdf: Buffer): EmailMessage {
  return {
    to,
    subject: `Your unofficial transcript, ${serial}`,
    text: [
      "Your unofficial transcript from the Department of Software Engineering, Federal University of Technology, Owerri, is attached.",
      "",
      `Serial: ${serial}`,
      `Anyone can check it is genuine at ${verifyAddress}`,
    ].join("\n"),
    attachments: [{ filename: `${serial}.pdf`, content: pdf }],
  };
}
