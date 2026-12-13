import { createHash, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { fail, succeed, type Result, type StoredTranscript, type TranscriptSnapshot } from "@sentportal/shared";
import { BrowserWindow, dialog } from "electron";
import type { TranscriptCheck, TranscriptRow, TranscriptView } from "../bridge/bridge-types";
import { apiAddress } from "../main/app-config";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { loadOneClass } from "../records/load-one-class";
import { findSemestersWithout } from "../records/semesters-without";
import { readSignature } from "../signature/signature-encryption";
import { buildTranscriptSnapshot } from "../transcript/build-transcript-snapshot";
import { describeTranscript } from "../transcript/describe-transcript";
import { longDate } from "../transcript/long-date";
import { letterhead } from "../transcript/placeholder-letterhead";
import { printPdf } from "../transcript/print-pdf";
import { qrSvg } from "../transcript/qr-svg";
import { encryptComment, readComment } from "../transcript/transcript-comment";
import { encryptSignedPdf, encryptSnapshot, readSignedPdf } from "../transcript/transcript-encryption";
import { transcriptHtml, type TranscriptSigning } from "../transcript/transcript-html";
import { transcriptWarnings } from "../transcript/transcript-warnings";
import { handleBridgeCall, isText } from "./handle-bridge-call";
import { loadOverview } from "./load-classes-overview";

const longestComment = 1000;

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const verifyAddressFor = (serial: string) => `${apiAddress()}/verify/${serial}`;

// the label of each class this person can see, by id
async function classLabels(): Promise<Map<string, string>> {
  const overview = await loadOverview();
  return new Map(overview.ok ? overview.value.classes.map((row) => [row.id, `Class of ${row.entrySession ?? "Unreadable"}`]) : []);
}

// stored transcripts as rows, decrypted here
async function describeAll(stored: readonly StoredTranscript[]): Promise<Result<TranscriptRow[], string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) return fail("not-unlocked");
  const labels = await classLabels();
  const rows: TranscriptRow[] = [];
  for (const each of stored) {
    const described = describeTranscript(unlocked.locker, each, labels);
    if (!described) return fail("unreadable-transcript");
    rows.push(described.row);
  }
  return succeed(rows);
}

// one transcript with its snapshot decrypted
async function loadTranscript(transcriptId: unknown): Promise<Result<{ stored: StoredTranscript; snapshot: TranscriptSnapshot; row: TranscriptRow }, string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) return fail("not-unlocked");
  if (!isText(transcriptId, 100)) return fail("transcript-not-found");
  const reply = await callApi("getTranscript", { transcriptId });
  if (!reply.ok) return reply;
  const described = describeTranscript(unlocked.locker, reply.value.transcript, await classLabels());
  if (!described) return fail("unreadable-transcript");
  return succeed({ stored: reply.value.transcript, ...described });
}

// asks where to save a pdf and writes it there. false if the dialog was closed.
async function saveWithDialog(pdf: Buffer, suggestedName: string): Promise<boolean> {
  const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  const options: Electron.SaveDialogOptions = {
    title: "Save the transcript",
    defaultPath: suggestedName,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  };
  const picked = window ? await dialog.showSaveDialog(window, options) : await dialog.showSaveDialog(options);
  if (picked.canceled || !picked.filePath) return false;
  await writeFile(picked.filePath, pdf);
  return true;
}

// draws a transcript as a pdf, signed or not
function drawPdf(snapshot: TranscriptSnapshot, stored: StoredTranscript, signing: TranscriptSigning | null): Promise<Buffer> {
  const html = transcriptHtml(snapshot, { serial: stored.serial, madeOn: longDate(stored.madeAt), signing }, letterhead);
  return printPdf(html, `Unofficial transcript ${stored.serial}`);
}

// the signed pdf as it was signed, checked against its fingerprint
async function signedPdfOf(stored: StoredTranscript): Promise<Result<Buffer, string>> {
  const unlocked = heldDepartmentKey();
  if (!unlocked) return fail("not-unlocked");
  const reply = await callApi("getSignedPdf", { transcriptId: stored.transcriptId });
  if (!reply.ok) return reply;
  const pdf = readSignedPdf(unlocked.locker, stored.transcriptId, reply.value.encryptedSignedPdf);
  if (!pdf || sha256(pdf) !== stored.pdfHash) return fail("unreadable-transcript");
  return succeed(pdf);
}

// the student's email on the class list now
async function studentEmail(stored: StoredTranscript): Promise<string | null> {
  const loaded = await loadOneClass(stored.cohortId);
  if (!loaded.ok) return null;
  return loaded.value.class.records.find((record) => record.studentId === stored.studentId)?.email ?? null;
}

// making transcripts, and moving them through submit, return, sign and send
export function registerTranscriptHandlers(): void {
  handleBridgeCall("transcripts.check", async (cohortId: unknown, studentId: unknown) => {
    const loaded = await loadOneClass(cohortId);
    if (!loaded.ok) return loaded;
    const { row, currentSession } = loaded.value;
    const record = loaded.value.class.records.find((each) => each.studentId === studentId);
    if (!record) return fail("no-such-student");
    const reply = await callApi("listTranscripts", { cohortId: record.cohortId, studentId: record.studentId });
    if (!reply.ok) return reply;
    const made = await describeAll(reply.value.transcripts);
    if (!made.ok) return made;
    const snapshot = buildTranscriptSnapshot(record, currentSession);
    const check: TranscriptCheck = {
      warnings: transcriptWarnings(snapshot, findSemestersWithout(row, currentSession, record)),
      canMake: snapshot.semesters.length > 0,
      made: made.value,
    };
    return succeed(check);
  });

  handleBridgeCall("transcripts.make", async (cohortId: unknown, studentId: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    const loaded = await loadOneClass(cohortId);
    if (!loaded.ok) return loaded;
    const record = loaded.value.class.records.find((each) => each.studentId === studentId);
    if (!record) return fail("no-such-student");
    const snapshot = buildTranscriptSnapshot(record, loaded.value.currentSession);
    if (snapshot.semesters.length === 0) return fail("no-results-yet");

    const transcriptId = randomUUID();
    const reply = await callApi("makeTranscript", {
      transcriptId,
      cohortId: record.cohortId,
      studentId: record.studentId,
      encryptedSnapshot: encryptSnapshot(unlocked.locker, transcriptId, snapshot),
    });
    return reply.ok ? succeed({ transcriptId, serial: reply.value.serial }) : reply;
  });

  handleBridgeCall("transcripts.list", async () => {
    const reply = await callApi("listTranscripts", { cohortId: null, studentId: null });
    return reply.ok ? describeAll(reply.value.transcripts) : reply;
  });

  handleBridgeCall("transcripts.get", async (transcriptId: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    const loaded = await loadTranscript(transcriptId);
    if (!loaded.ok) return loaded;
    const { stored, snapshot, row } = loaded.value;
    const view: TranscriptView = {
      ...row,
      signedByName: stored.signedByName,
      pdfHash: stored.pdfHash,
      snapshot,
      returns: stored.returns.map((each) => ({
        returnedAt: each.returnedAt,
        byName: each.byName,
        comment: readComment(unlocked.locker, each.returnId, each.encryptedComment) ?? "This comment can't be read.",
      })),
      studentEmail: await studentEmail(stored),
      verifyAddress: verifyAddressFor(stored.serial),
    };
    return succeed(view);
  });

  handleBridgeCall("transcripts.savePdf", async (transcriptId: unknown) => {
    const loaded = await loadTranscript(transcriptId);
    if (!loaded.ok) return loaded;
    const { stored, snapshot } = loaded.value;
    if (stored.pdfHash) {
      const pdf = await signedPdfOf(stored);
      if (!pdf.ok) return pdf;
      return succeed(await saveWithDialog(pdf.value, `${stored.serial} ${snapshot.regNumber} signed.pdf`));
    }
    const pdf = await drawPdf(snapshot, stored, null);
    return succeed(await saveWithDialog(pdf, `${stored.serial} ${snapshot.regNumber} unsigned.pdf`));
  });

  handleBridgeCall("transcripts.submit", async (transcriptId: unknown) => {
    if (!isText(transcriptId, 100)) return fail("transcript-not-found");
    return callApi("submitTranscript", { transcriptId });
  });

  handleBridgeCall("transcripts.returnWithComment", async (transcriptId: unknown, comment: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    if (!isText(transcriptId, 100)) return fail("transcript-not-found");
    if (!isText(comment, longestComment) || comment.trim() === "") return fail("comment-needed");
    const returnId = randomUUID();
    return callApi("returnTranscript", { transcriptId, returnId, encryptedComment: encryptComment(unlocked.locker, returnId, comment.trim()) });
  });

  // drawn here with the hod's signature, the date and a qr code for the
  // verify page. the server keeps the signed pdf encrypted and its fingerprint.
  handleBridgeCall("transcripts.sign", async (transcriptId: unknown) => {
    const unlocked = heldDepartmentKey();
    if (!unlocked) return fail("not-unlocked");
    const loaded = await loadTranscript(transcriptId);
    if (!loaded.ok) return loaded;
    const { stored, snapshot } = loaded.value;
    if (stored.status !== "draft" && stored.status !== "awaiting-signature") return fail("wrong-status");

    const signatureReply = await callApi("getSignature", {});
    if (!signatureReply.ok) return signatureReply;
    const signature = signatureReply.value.encryptedSignature ? readSignature(unlocked.locker, signatureReply.value.encryptedSignature) : null;
    if (!signature) return fail("no-signature");

    const verifyAddress = verifyAddressFor(stored.serial);
    const pdf = await drawPdf(snapshot, stored, {
      signatureDataUrl: signature,
      signedOn: longDate(new Date().toISOString()),
      verifyAddress,
      qrSvg: qrSvg(verifyAddress, 84),
    });
    const reply = await callApi("signTranscript", {
      transcriptId: stored.transcriptId,
      pdfHash: sha256(pdf),
      encryptedSignedPdf: encryptSignedPdf(unlocked.locker, stored.transcriptId, pdf),
    });
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("transcripts.sendToStudent", async (transcriptId: unknown) => {
    const loaded = await loadTranscript(transcriptId);
    if (!loaded.ok) return loaded;
    const { stored } = loaded.value;
    if (!stored.pdfHash) return fail("not-signed");
    const email = await studentEmail(stored);
    if (!email) return fail("student-has-no-email");
    const pdf = await signedPdfOf(stored);
    if (!pdf.ok) return pdf;
    const reply = await callApi("sendTranscriptToStudent", { transcriptId: stored.transcriptId, email, signedPdf: pdf.value.toString("base64") });
    return reply.ok ? succeed({ sentTo: email }) : reply;
  });
}
