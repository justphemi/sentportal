// every encrypted value is laid out like this, byte by byte:
//
//   [ format version : 1 byte ]
//   [ key version    : 2 bytes ]   which department key encrypted it (after key rotation)
//   [ nonce          : 24 bytes ]  random, different for every single value
//   [ ciphertext + 16 byte tag ]   the tag makes any change detectable
//
// the version numbers let us change the method or the key later
// without breaking anything already stored.

export const currentFormatVersion = 1;
export const nonceLength = 24;
const headerLength = 1 + 2 + nonceLength;
const tagLength = 16;

export type EncryptedValueParts = {
  readonly formatVersion: number;
  readonly keyVersion: number;
  readonly nonce: Uint8Array;
  readonly ciphertext: Uint8Array;
};

// the header is everything before the ciphertext. it is also fed into the
// encryption as "associated data", so changing the version numbers breaks
// the tag and the value refuses to decrypt.
export function buildHeader(keyVersion: number, nonce: Uint8Array): Uint8Array {
  const header = new Uint8Array(headerLength);
  header[0] = currentFormatVersion;
  header[1] = (keyVersion >> 8) & 0xff;
  header[2] = keyVersion & 0xff;
  header.set(nonce, 3);
  return header;
}

// glues the header and ciphertext together for storage
export function joinEncryptedValue(header: Uint8Array, ciphertext: Uint8Array): Uint8Array {
  const joined = new Uint8Array(header.length + ciphertext.length);
  joined.set(header, 0);
  joined.set(ciphertext, header.length);
  return joined;
}

// splits stored bytes back into their parts. returns null if the bytes
// are too short or from a format version we don't know.
export function splitEncryptedValue(bytes: Uint8Array): (EncryptedValueParts & { readonly header: Uint8Array }) | null {
  if (bytes.length < headerLength + tagLength) {
    return null;
  }
  const formatVersion = bytes[0];
  const keyVersionHigh = bytes[1];
  const keyVersionLow = bytes[2];
  if (formatVersion !== currentFormatVersion || keyVersionHigh === undefined || keyVersionLow === undefined) {
    return null;
  }
  return {
    formatVersion,
    keyVersion: (keyVersionHigh << 8) | keyVersionLow,
    nonce: bytes.slice(3, headerLength),
    ciphertext: bytes.slice(headerLength),
    header: bytes.slice(0, headerLength),
  };
}
