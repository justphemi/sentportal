import { app, safeStorage } from "electron";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { z } from "zod";

// small files this app keeps on disk (the device's private key, the session
// token) are encrypted by the operating system before they're written:
// the keychain on macos, dpapi on windows. another user on the same computer,
// or someone who copies the files off it, can't read them.

// where a protected file lives, inside this app's own data folder
function pathFor(name: string): string {
  return join(app.getPath("userData"), "protected", `${name}.bin`);
}

// saves a value, encrypted by the operating system.
// written to a temporary file first, so a crash mid-write can't leave a broken file.
export async function saveProtected(name: string, value: unknown): Promise<void> {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("this computer can't protect saved data (no system keychain available)");
  }
  const path = pathFor(name);
  await mkdir(join(app.getPath("userData"), "protected"), { recursive: true });
  await writeFile(`${path}.tmp`, safeStorage.encryptString(JSON.stringify(value)));
  await rename(`${path}.tmp`, path);
}

// reads a saved value back and checks its shape.
// returns null if it doesn't exist, can't be decrypted, or looks wrong.
export async function readProtected<Schema extends z.ZodType>(name: string, schema: Schema): Promise<z.infer<Schema> | null> {
  let stored: Buffer;
  try {
    stored = await readFile(pathFor(name));
  } catch {
    return null;
  }
  try {
    const checked = schema.safeParse(JSON.parse(safeStorage.decryptString(stored)));
    return checked.success ? checked.data : null;
  } catch {
    return null;
  }
}

// deletes a saved value
export async function removeProtected(name: string): Promise<void> {
  await rm(pathFor(name), { force: true });
}
