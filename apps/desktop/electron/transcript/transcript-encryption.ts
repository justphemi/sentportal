import type { DataLocker, EncryptedValue } from "@sentportal/crypto";
import { transcriptSnapshotSchema, type TranscriptSnapshot } from "@sentportal/shared";

// a transcript's snapshot is bound to its row, so it can't be swapped
// onto another transcript
const snapshotLocation = (transcriptId: string) => ({ table: "transcripts", rowId: transcriptId, field: "snapshot" });

export function encryptSnapshot(locker: DataLocker, transcriptId: string, snapshot: TranscriptSnapshot): string {
  return locker.encryptJson(snapshot, snapshotLocation(transcriptId));
}

// null if it can't be read
export function readSnapshot(locker: DataLocker, transcriptId: string, encrypted: string): TranscriptSnapshot | null {
  const read = locker.decryptJson(transcriptSnapshotSchema, encrypted as EncryptedValue, snapshotLocation(transcriptId));
  return read.ok ? read.value : null;
}

// the signed pdf, kept so the copy saved, sent and verified is always the
// one that was signed
const signedPdfLocation = (transcriptId: string) => ({ table: "transcripts", rowId: transcriptId, field: "signed-pdf" });

export function encryptSignedPdf(locker: DataLocker, transcriptId: string, pdf: Buffer): string {
  return locker.encryptText(pdf.toString("base64"), signedPdfLocation(transcriptId));
}

export function readSignedPdf(locker: DataLocker, transcriptId: string, encrypted: string): Buffer | null {
  const read = locker.decryptText(encrypted as EncryptedValue, signedPdfLocation(transcriptId));
  return read.ok ? Buffer.from(read.value, "base64") : null;
}
