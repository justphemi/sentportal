import { beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createDataLocker } from "../create-data-locker";
import { createDepartmentKey } from "../create-main-keys";
import type { EncryptedValue } from "../crypto-types";
import { prepareCrypto } from "../prepare-crypto";
import { bytesToText, textToBytes } from "../text-encoding";

beforeAll(prepareCrypto);

const gradeLocation = { table: "semester_records", rowId: "row-1", field: "data" };

describe("data locker", () => {
  it("gets back exactly what was encrypted", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    const stored = locker.encryptText("SEN 301: A", gradeLocation);
    expect(locker.decryptText(stored, gradeLocation)).toEqual({ ok: true, value: "SEN 301: A" });
  });

  it("handles empty text and non english characters", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    for (const text of ["", "Ọlá Adébáyọ̀", "😀"]) {
      expect(locker.decryptText(locker.encryptText(text, gradeLocation), gradeLocation)).toEqual({ ok: true, value: text });
    }
  });

  it("never gives the same ciphertext twice for the same value", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    expect(locker.encryptText("A", gradeLocation)).not.toEqual(locker.encryptText("A", gradeLocation));
  });

  it("refuses a value that was changed after saving", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    const bytes = textToBytes(locker.encryptText("A", gradeLocation));
    if (!bytes) throw new Error("expected valid base64");
    // flip one bit in the last byte
    bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 1;
    const tampered = bytesToText(bytes) as EncryptedValue;
    expect(locker.decryptText(tampered, gradeLocation)).toEqual({ ok: false, reason: "tampered-or-wrong-key" });
  });

  it("refuses a value moved to another student's row", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    const stored = locker.encryptText("A", gradeLocation);
    const otherRow = { ...gradeLocation, rowId: "row-2" };
    expect(locker.decryptText(stored, otherRow)).toEqual({ ok: false, reason: "tampered-or-wrong-key" });
  });

  it("refuses a value moved to another field", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    const stored = locker.encryptText("A", gradeLocation);
    expect(locker.decryptText(stored, { ...gradeLocation, field: "other" }).ok).toBe(false);
  });

  it("refuses the wrong key", () => {
    const first = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    const second = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    expect(second.decryptText(first.encryptText("A", gradeLocation), gradeLocation).ok).toBe(false);
  });

  it("refuses text that isn't an encrypted value", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    expect(locker.decryptText("hello" as EncryptedValue, gradeLocation)).toEqual({ ok: false, reason: "unreadable" });
  });

  it("reads old values after a key rotation and writes new ones with the new key", () => {
    const oldKey = createDepartmentKey();
    const newKey = createDepartmentKey();
    const before = createDataLocker([{ version: 1, key: oldKey }]);
    const after = createDataLocker([
      { version: 1, key: oldKey },
      { version: 2, key: newKey },
    ]);
    const oldValue = before.encryptText("B", gradeLocation);
    expect(after.decryptText(oldValue, gradeLocation)).toEqual({ ok: true, value: "B" });
    expect(after.currentKeyVersion).toBe(2);

    // a locker that only has the new key can't read values from the old one
    const newOnly = createDataLocker([{ version: 2, key: newKey }]);
    expect(newOnly.decryptText(oldValue, gradeLocation)).toEqual({ ok: false, reason: "unknown-key-version" });
  });

  it("checks json against a schema when reading it back", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    const stored = locker.encryptJson({ name: "Ada", cgpa: 4.5 }, gradeLocation);
    const studentShape = z.object({ name: z.string(), cgpa: z.number() });
    expect(locker.decryptJson(studentShape, stored, gradeLocation)).toEqual({ ok: true, value: { name: "Ada", cgpa: 4.5 } });

    const wrongShape = z.object({ regNumber: z.string() });
    expect(locker.decryptJson(wrongShape, stored, gradeLocation)).toEqual({ ok: false, reason: "unexpected-shape" });
  });

  it("is fast enough to decrypt a whole department at once", () => {
    const locker = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    const values = Array.from({ length: 20_000 }, (_, index) =>
      locker.encryptText(`grade ${index}`, { ...gradeLocation, rowId: String(index) }),
    );
    const startedAt = performance.now();
    values.forEach((value, index) => locker.decryptText(value, { ...gradeLocation, rowId: String(index) }));
    // a generous limit so slow ci machines don't fail; on a laptop it's far quicker
    expect(performance.now() - startedAt).toBeLessThan(2000);
    // only the decrypting is timed above. encrypting the 20,000 test values
    // first can take a while on a busy machine, so the test itself gets longer.
  }, 60_000);
});
