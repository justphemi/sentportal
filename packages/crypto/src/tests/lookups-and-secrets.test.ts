import { beforeAll, describe, expect, it } from "vitest";
import { createDepartmentKey, readServerKey } from "../create-main-keys";
import { makeLookupHash } from "../make-lookup-hash";
import { prepareCrypto } from "../prepare-crypto";
import { createLoginCode, createSessionToken, hashesMatch, hashSecret } from "../secrets";
import { randomBytes } from "node:crypto";

beforeAll(prepareCrypto);

const serverKeySetting = randomBytes(32).toString("base64");

describe("lookup hashes", () => {
  it("are the same for the same value and different across kinds and keys", () => {
    const key = createDepartmentKey();
    const first = makeLookupHash(key, "reg-number", "2019/1234");
    expect(makeLookupHash(key, "reg-number", "2019/1234")).toBe(first);
    expect(makeLookupHash(key, "email", "2019/1234")).not.toBe(first);
    expect(makeLookupHash(createDepartmentKey(), "reg-number", "2019/1234")).not.toBe(first);
  });
});

describe("server key", () => {
  it("accepts 32 bytes of standard base64 and rejects anything else", () => {
    expect(readServerKey(serverKeySetting)).not.toBeNull();
    expect(readServerKey(undefined)).toBeNull();
    expect(readServerKey("")).toBeNull();
    expect(readServerKey(randomBytes(16).toString("base64"))).toBeNull();
  });
});

describe("secrets", () => {
  it("makes six digit login codes", () => {
    for (let attempt = 0; attempt < 200; attempt += 1) {
      expect(createLoginCode()).toMatch(/^\d{6}$/);
    }
  });

  it("makes unique session tokens", () => {
    expect(createSessionToken()).not.toBe(createSessionToken());
  });

  it("matches the hash of the same secret only", () => {
    const serverKey = readServerKey(serverKeySetting);
    if (!serverKey) throw new Error("expected a valid server key");
    const hash = hashSecret(serverKey, "123456");
    expect(hashesMatch(hash, hashSecret(serverKey, "123456"))).toBe(true);
    expect(hashesMatch(hash, hashSecret(serverKey, "123457"))).toBe(false);
  });
});
