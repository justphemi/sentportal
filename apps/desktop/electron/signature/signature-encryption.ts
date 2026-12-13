import type { DataLocker, EncryptedValue } from "@sentportal/crypto";
import { readSignatureDataUrl } from "./signature-image";

const signatureLocation = { table: "department", rowId: "1", field: "signature" };

export function encryptSignature(locker: DataLocker, dataUrl: string): string {
  return locker.encryptText(dataUrl, signatureLocation);
}

// the signature's data url, or null if it can't be read or isn't an image
export function readSignature(locker: DataLocker, encrypted: string): string | null {
  const read = locker.decryptText(encrypted as EncryptedValue, signatureLocation);
  if (!read.ok) return null;
  return readSignatureDataUrl(read.value).ok ? read.value : null;
}
