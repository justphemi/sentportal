import { makeLookupHash, type DataLocker, type LookupHash, type ServerKey } from "@sentportal/crypto";
import type { EmailAddress } from "@sentportal/shared";
import type { AccountRow } from "../database/tables/accounts-table";
import type { LoggedInAccount } from "../server/api-tools";

// where each encrypted account field lives, so it only decrypts in its own row
function emailLocation(accountId: string) {
  return { table: "accounts", rowId: accountId, field: "email" };
}
function nameLocation(accountId: string) {
  return { table: "accounts", rowId: accountId, field: "name" };
}

// the lookup hash used to find an account by its email
export function emailLookupFor(serverKey: ServerKey, email: EmailAddress): LookupHash {
  return makeLookupHash(serverKey, "email", email);
}

// encrypts a new account's email and name for saving
export function encryptAccountDetails(locker: DataLocker, accountId: string, email: EmailAddress, name: string) {
  return {
    encryptedEmail: locker.encryptText(email, emailLocation(accountId)),
    encryptedName: locker.encryptText(name, nameLocation(accountId)),
  };
}

// decrypts a saved account. returns null if its details don't decrypt,
// which would mean the server key changed or the row was tampered with.
export function readAccount(locker: DataLocker, row: AccountRow): LoggedInAccount | null {
  const email = locker.decryptText(row.encryptedEmail, emailLocation(row.id));
  const name = locker.decryptText(row.encryptedName, nameLocation(row.id));
  if (!email.ok || !name.ok) {
    console.error(`account ${row.id} could not be decrypted: ${email.ok ? "" : email.reason} ${name.ok ? "" : name.reason}`);
    return null;
  }
  return { id: row.id, email: email.value, name: name.value, role: row.role };
}
