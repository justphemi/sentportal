import type { DataLocker, EncryptedValue } from "@sentportal/crypto";
import { z } from "zod";

// the hod's comment when returning a transcript, encrypted with the
// department key and bound to its return
const commentSchema = z.object({ comment: z.string() });
const commentLocation = (returnId: string) => ({ table: "transcript_returns", rowId: returnId, field: "comment" });

export function encryptComment(locker: DataLocker, returnId: string, comment: string): string {
  return locker.encryptJson({ comment }, commentLocation(returnId));
}

export function readComment(locker: DataLocker, returnId: string, encrypted: string): string | null {
  const read = locker.decryptJson(commentSchema, encrypted as EncryptedValue, commentLocation(returnId));
  return read.ok ? read.value.comment : null;
}
