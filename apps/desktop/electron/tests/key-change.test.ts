import { createDataLocker, createDepartmentKey, makeLookupHash, prepareCrypto, readKeyVersion, type EncryptedValue } from "@sentportal/crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { encryptRowAgain } from "../key-change/encrypt-row-again";

// one row of a key change: opened with the old key, locked with the new
// one in the same place, and its lookup hash made again

beforeAll(async () => {
  await prepareCrypto();
});

describe("encrypting a row again", () => {
  it("moves each value to the new key and remakes the lookup", () => {
    const oldKey = createDepartmentKey();
    const newKey = createDepartmentKey();
    const oldLocker = createDataLocker([{ version: 1, key: oldKey }]);
    const both = createDataLocker([
      { version: 1, key: oldKey },
      { version: 2, key: newKey },
    ]);
    const details = { regNumber: "20221000001", name: "OKAFOR", email: null };
    const location = { table: "students", rowId: "s1", field: "details" };
    const row = { id: "s1", values: { details: oldLocker.encryptJson(details, location) }, lookup: "old" };

    const again = encryptRowAgain(both, newKey, "students", row);
    if (!again.ok) throw new Error(again.field);
    const value = again.row.values["details"] as EncryptedValue;
    expect(readKeyVersion(value)).toBe(2);
    expect(createDataLocker([{ version: 2, key: newKey }]).decryptText(value, location)).toEqual({ ok: true, value: JSON.stringify(details) });
    expect(again.row.lookup).toBe(makeLookupHash(newKey, "reg-number", "20221000001"));
  });

  it("leaves empty values empty, and stops on a value that won't open", () => {
    const oldKey = createDepartmentKey();
    const newKey = createDepartmentKey();
    const both = createDataLocker([
      { version: 1, key: oldKey },
      { version: 2, key: newKey },
    ]);
    const elsewhere = createDataLocker([{ version: 1, key: createDepartmentKey() }]);
    const pdf = elsewhere.encryptText("x", { table: "transcripts", rowId: "t1", field: "signed-pdf" });

    const empty = encryptRowAgain(both, newKey, "transcripts", { id: "t1", values: { "signed-pdf": null }, lookup: null });
    expect(empty).toEqual({ ok: true, row: { id: "t1", values: { "signed-pdf": null }, lookup: null } });
    expect(encryptRowAgain(both, newKey, "transcripts", { id: "t1", values: { "signed-pdf": pdf }, lookup: null })).toEqual({ ok: false, field: "transcripts signed-pdf" });
  });
});
