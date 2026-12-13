import { useSodium } from "./prepare-crypto";

// all binary values are stored and sent as url safe base64 without padding,
// so they can sit in json, urls and database text columns unchanged

// turns bytes into base64 text
export function bytesToText(bytes: Uint8Array): string {
  const sodium = useSodium();
  return sodium.to_base64(bytes, sodium.base64_variants.URLSAFE_NO_PADDING);
}

// turns base64 text back into bytes. returns null if the text isn't valid base64.
export function textToBytes(text: string): Uint8Array | null {
  const sodium = useSodium();
  try {
    return sodium.from_base64(text, sodium.base64_variants.URLSAFE_NO_PADDING);
  } catch {
    return null;
  }
}

// turns a normal string into utf-8 bytes
export function stringToBytes(value: string): Uint8Array {
  return useSodium().from_string(value);
}

// turns utf-8 bytes back into a normal string
export function bytesToString(bytes: Uint8Array): string {
  return useSodium().to_string(bytes);
}
