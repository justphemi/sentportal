// everything the app and the api need for encryption comes from here.
// each job lives in its own file; read SECURITY.md for the whole picture.

export { prepareCrypto } from "./prepare-crypto";
export type * from "./crypto-types";
export { createDepartmentKey, readServerKey, asDepartmentKey } from "./create-main-keys";
export { createDataLocker, type DataLocker, type VersionedKey } from "./create-data-locker";
export { readKeyVersion, type DecryptFailure } from "./decrypt-text";
export type { ValueLocation } from "./value-location";
export {
  createDeviceKeyPair,
  isValidDevicePublicKey,
  privateKeyToText,
  textToPrivateKey,
  publicKeyFromPrivateKey,
  type DeviceKeyPair,
} from "./device-keys";
export { shareDepartmentKey, openSharedDepartmentKey } from "./share-department-key";
export { createRecoveryCode, formatRecoveryCode, readTypedRecoveryCode } from "./recovery-code";
export { lockWithRecoveryCode, unlockWithRecoveryCode } from "./recovery-lock";
export { makeRecoveryProof } from "./recovery-proof";
export { makeLookupHash, type LookupKind } from "./make-lookup-hash";
export { createLoginCode, createSessionToken, hashSecret, hashesMatch } from "./secrets";
