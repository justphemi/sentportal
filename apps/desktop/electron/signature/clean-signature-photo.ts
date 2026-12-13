import { nativeImage } from "electron";
import { largestSignatureBytes } from "./signature-image";
import { liftInk } from "./lift-ink";

// a photo or scan of the hod's signature, made ready to save: the paper
// removed, cropped to the ink, and made small enough to keep. phone
// photos can be several megabytes; what is kept is a small png.

// photos bigger than this are refused before reading
export const largestPhotoBytes = 20 * 1024 * 1024;
// the photo is shrunk to this width first, which is plenty for a signature
const workingWidth = 1600;
// and the kept signature is at most this big
const keptWidth = 900;
const keptHeight = 300;

export type CleanedSignature = { ok: true; dataUrl: string } | { ok: false; reason: "signature-not-an-image" | "no-ink-found" | "signature-too-big" };

export function cleanSignaturePhoto(bytes: Buffer): CleanedSignature {
  let image = nativeImage.createFromBuffer(bytes);
  if (image.isEmpty()) return { ok: false, reason: "signature-not-an-image" };
  if (image.getSize().width > workingWidth) image = image.resize({ width: workingWidth, quality: "good" });

  const { width, height } = image.getSize();
  const ink = liftInk({ width, height, data: new Uint8Array(image.toBitmap()) });
  if (!ink) return { ok: false, reason: "no-ink-found" };

  let kept = nativeImage.createFromBitmap(Buffer.from(ink.data), { width: ink.width, height: ink.height });
  const shrink = Math.min(1, keptWidth / ink.width, keptHeight / ink.height);
  if (shrink < 1) {
    kept = kept.resize({ width: Math.max(1, Math.round(ink.width * shrink)), height: Math.max(1, Math.round(ink.height * shrink)), quality: "best" });
  }
  let png = kept.toPNG();
  // very busy photos can still come out large: halve until it fits
  while (png.length > largestSignatureBytes && kept.getSize().width > 150) {
    kept = kept.resize({ width: Math.round(kept.getSize().width / 2), quality: "best" });
    png = kept.toPNG();
  }
  if (png.length > largestSignatureBytes) return { ok: false, reason: "signature-too-big" };
  return { ok: true, dataUrl: `data:image/png;base64,${png.toString("base64")}` };
}
