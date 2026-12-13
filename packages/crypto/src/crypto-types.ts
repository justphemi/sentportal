// these "branded" types are plain strings and byte arrays at runtime,
// but typescript treats each one as its own type. that way a department
// key can't be passed where a device key is expected, and an encrypted
// value can't be shown on screen as if it were plain text.

declare const brand: unique symbol;
type Branded<Base, Name extends string> = Base & { readonly [brand]: Name };

// the one key that encrypts all department data. 32 random bytes.
export type DepartmentKey = Branded<Uint8Array, "DepartmentKey">;

// the api's own key for account emails and names. 32 random bytes.
export type ServerKey = Branded<Uint8Array, "ServerKey">;

// a key made from a main key for one single purpose (see derive-purpose-key.ts)
export type PurposeKey = Branded<Uint8Array, "PurposeKey">;

// each device's own key pair. the private half never leaves the device.
export type DevicePublicKey = Branded<string, "DevicePublicKey">;
export type DevicePrivateKey = Branded<Uint8Array, "DevicePrivateKey">;

// ciphertext as stored in the database, base64 text
export type EncryptedValue = Branded<string, "EncryptedValue">;

// the department key sealed so only one device can open it
export type SharedDepartmentKey = Branded<string, "SharedDepartmentKey">;

// the department key locked with the recovery code
export type RecoveryLockedKey = Branded<string, "RecoveryLockedKey">;

// the code the hod prints and keeps safe, e.g. "7K3M-QF2P-..."
export type RecoveryCode = Branded<string, "RecoveryCode">;

// a keyed hash used to find equal values without revealing them
export type LookupHash = Branded<string, "LookupHash">;

// a one way hash of a secret like a login code or a session token
export type SecretHash = Branded<string, "SecretHash">;
