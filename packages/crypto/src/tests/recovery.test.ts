import { beforeAll, describe, expect, it } from "vitest";
import { createDepartmentKey } from "../create-main-keys";
import { createRecoveryCode, formatRecoveryCode, readTypedRecoveryCode } from "../recovery-code";
import { lockWithRecoveryCode, unlockWithRecoveryCode } from "../recovery-lock";
import { makeRecoveryProof } from "../recovery-proof";
import { prepareCrypto } from "../prepare-crypto";

beforeAll(prepareCrypto);

describe("recovery code", () => {
  it("is 26 characters of crockford base32", () => {
    const code = createRecoveryCode();
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  it("reads back a code typed with dashes, spaces, lowercase and look-alike letters", () => {
    const code = createRecoveryCode();
    const typed = formatRecoveryCode(code).toLowerCase().replaceAll("0", "o").replaceAll("-", " - ");
    expect(readTypedRecoveryCode(typed)).toBe(code);
  });

  it("rejects incomplete or invalid codes", () => {
    expect(readTypedRecoveryCode("ABCD-EFGH")).toBeNull();
    expect(readTypedRecoveryCode("U".repeat(26))).toBeNull();
  });

  it("unlocks the department key with the right code and refuses a wrong one", () => {
    const departmentKey = createDepartmentKey();
    const code = createRecoveryCode();
    const locked = lockWithRecoveryCode(departmentKey, code);

    const unlocked = unlockWithRecoveryCode(locked, code);
    expect(unlocked.ok && Array.from(unlocked.value)).toEqual(Array.from(departmentKey));

    expect(unlockWithRecoveryCode(locked, createRecoveryCode())).toEqual({ ok: false, reason: "wrong-code" });
    // argon2id is slow on purpose and runs three times here
  }, 60_000);

  it("gives the same proof for the same key and a different proof for another key", () => {
    const departmentKey = createDepartmentKey();
    expect(makeRecoveryProof(departmentKey)).toBe(makeRecoveryProof(departmentKey));
    expect(makeRecoveryProof(departmentKey)).not.toBe(makeRecoveryProof(createDepartmentKey()));
  });
});
