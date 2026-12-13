import type { DataLocker } from "@sentportal/crypto";
import type { StoredTranscript, TranscriptSnapshot } from "@sentportal/shared";
import type { TranscriptRow } from "../bridge/bridge-types";
import { readSnapshot } from "./transcript-encryption";

// a stored transcript with its snapshot decrypted, as a row for lists.
// null if the snapshot can't be read.
export function describeTranscript(
  locker: DataLocker,
  stored: StoredTranscript,
  classLabels: ReadonlyMap<string, string>,
): { row: TranscriptRow; snapshot: TranscriptSnapshot } | null {
  const snapshot = readSnapshot(locker, stored.transcriptId, stored.encryptedSnapshot);
  if (!snapshot) return null;
  return {
    snapshot,
    row: {
      transcriptId: stored.transcriptId,
      cohortId: stored.cohortId,
      studentId: stored.studentId,
      classLabel: classLabels.get(stored.cohortId) ?? "A removed class",
      serial: stored.serial,
      status: stored.status,
      regNumber: snapshot.regNumber,
      name: snapshot.name,
      madeAt: stored.madeAt,
      madeByName: stored.madeByName,
      submittedAt: stored.submittedAt,
      signedAt: stored.signedAt,
      sentAt: stored.sentAt,
    },
  };
}
