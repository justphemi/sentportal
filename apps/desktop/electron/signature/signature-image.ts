// the hod's signature: a png or jpeg, kept as a data url so it can go
// straight into a transcript's html. checked by its first bytes, not by
// its name, so nothing else can be passed off as an image.

export const largestSignatureBytes = 250 * 1024;

const kinds = [
  { mime: "image/png", starts: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "image/jpeg", starts: [0xff, 0xd8, 0xff] },
] as const;

// a data url for these image bytes, or why they can't be a signature
export function signatureFromBytes(bytes: Buffer): { ok: true; dataUrl: string } | { ok: false; reason: "signature-too-big" | "signature-not-an-image" } {
  if (bytes.length > largestSignatureBytes) return { ok: false, reason: "signature-too-big" };
  const kind = kinds.find((each) => each.starts.every((byte, index) => bytes[index] === byte));
  if (!kind) return { ok: false, reason: "signature-not-an-image" };
  return { ok: true, dataUrl: `data:${kind.mime};base64,${bytes.toString("base64")}` };
}

// checks a data url from the screens (a drawn or chosen signature) the same way
export function readSignatureDataUrl(dataUrl: string) {
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match?.[2]) return { ok: false as const, reason: "signature-not-an-image" as const };
  return signatureFromBytes(Buffer.from(match[2], "base64"));
}
