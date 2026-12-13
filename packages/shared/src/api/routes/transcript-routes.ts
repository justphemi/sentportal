import { z } from "zod";
import { defineRoute } from "../define-route";

// transcripts: the server gives each one its serial and keeps its snapshot,
// encrypted by the app with the department key. the unsigned pdf is made on
// the computer and never sent here. once signed, the signed pdf is kept
// encrypted, so the copy saved, sent and verified is always the one signed.
//
// draft ── submit ──► awaiting-signature ── sign ──► signed ── send ──► sent
//                          └── return with a comment ──► draft
// the hod can also sign a draft directly.

export const transcriptStatusSchema = z.enum(["draft", "awaiting-signature", "signed", "sent"]);
export type TranscriptStatus = z.infer<typeof transcriptStatusSchema>;

// a sha-256 of the signed pdf, in hex
export const pdfHashSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const transcriptReturnSchema = z.object({
  returnId: z.string(),
  returnedAt: z.string(),
  byName: z.string(),
  encryptedComment: z.string(),
});

export const storedTranscriptSchema = z.object({
  transcriptId: z.string(),
  cohortId: z.string(),
  studentId: z.string(),
  serial: z.string(),
  status: transcriptStatusSchema,
  madeAt: z.string(),
  madeByName: z.string(),
  submittedAt: z.string().nullable(),
  signedAt: z.string().nullable(),
  signedByName: z.string().nullable(),
  sentAt: z.string().nullable(),
  pdfHash: z.string().nullable(),
  encryptedSnapshot: z.string(),
  // oldest first
  returns: z.array(transcriptReturnSchema),
});
export type StoredTranscript = z.infer<typeof storedTranscriptSchema>;

const transcriptFailures = ["transcript-not-found", "not-your-class", "class-not-found"] as const;

export const makeTranscript = defineRoute({
  path: "/transcripts/make",
  access: "approved-device",
  input: z.object({
    transcriptId: z.uuid(),
    cohortId: z.string(),
    studentId: z.string(),
    encryptedSnapshot: z.string().min(1).max(500_000),
  }),
  output: z.object({ serial: z.string(), madeAt: z.string() }),
  failures: ["not-your-class", "class-not-found", "student-not-found"],
});

// transcripts newest first: of one class (and one student, when given), or
// with no class, of every class this person can see
export const listTranscripts = defineRoute({
  path: "/transcripts/list",
  access: "approved-device",
  input: z.object({ cohortId: z.string().nullable(), studentId: z.string().nullable() }),
  output: z.object({ transcripts: z.array(storedTranscriptSchema) }),
  failures: ["not-your-class", "class-not-found"],
});

export const mostListedTranscripts = 1000;

export const getTranscript = defineRoute({
  path: "/transcripts/get",
  access: "approved-device",
  input: z.object({ transcriptId: z.string() }),
  output: z.object({ transcript: storedTranscriptSchema }),
  failures: [...transcriptFailures],
});

// sends a draft to the hod, and emails the hod a link to it
export const submitTranscript = defineRoute({
  path: "/transcripts/submit",
  access: "approved-device",
  input: z.object({ transcriptId: z.string() }),
  output: z.object({ emailed: z.boolean() }),
  failures: [...transcriptFailures, "wrong-status"],
});

// sends a submitted transcript back as a draft, with a comment encrypted by
// the app. whoever submitted it is emailed a link.
export const returnTranscript = defineRoute({
  path: "/transcripts/return",
  access: "hod-only",
  input: z.object({ transcriptId: z.string(), returnId: z.uuid(), encryptedComment: z.string().min(1).max(20_000) }),
  output: z.object({ emailed: z.boolean() }),
  failures: [...transcriptFailures, "wrong-status"],
});

export const signTranscript = defineRoute({
  path: "/transcripts/sign",
  access: "hod-only",
  input: z.object({ transcriptId: z.string(), pdfHash: pdfHashSchema, encryptedSignedPdf: z.string().min(1).max(1_800_000) }),
  output: z.object({ signedAt: z.string() }),
  failures: [...transcriptFailures, "wrong-status"],
});

export const getSignedPdf = defineRoute({
  path: "/transcripts/signed-pdf",
  access: "approved-device",
  input: z.object({ transcriptId: z.string() }),
  output: z.object({ encryptedSignedPdf: z.string() }),
  failures: [...transcriptFailures, "not-signed"],
});

// emails the signed pdf to the student. the server checks the pdf is the
// one that was signed, sends it, and keeps no copy.
export const sendTranscriptToStudent = defineRoute({
  path: "/transcripts/send",
  access: "hod-only",
  input: z.object({ transcriptId: z.string(), email: z.email().max(320), signedPdf: z.base64().max(1_400_000) }),
  output: z.object({ sentAt: z.string() }),
  failures: [...transcriptFailures, "not-signed", "not-the-signed-pdf", "email-not-sent"],
});

// the hod's signature image, encrypted by the app with the department key
export const getSignature = defineRoute({
  path: "/signature/get",
  access: "hod-only",
  input: z.object({}),
  output: z.object({ encryptedSignature: z.string().nullable() }),
  failures: [],
});

export const saveSignature = defineRoute({
  path: "/signature/save",
  access: "hod-only",
  input: z.object({ encryptedSignature: z.string().min(1).max(600_000) }),
  output: z.object({ saved: z.literal(true) }),
  failures: [],
});
