# How SENTPORTAL protects student records

Written for the HOD and anyone reviewing the system. It describes what is built today. Where something is planned but not built yet, it says so.

## The short version

- Student records are encrypted on the department's own computers before they are sent anywhere. The server and the database only ever hold scrambled data.
- Only computers the HOD has approved can unlock the data. Approving a computer is what gives it the key.
- Nobody else can read the data: not the hosting company, not someone with a copy of the database, not the developers.
- The encryption uses libsodium, a widely used library that has been independently audited. Nothing is home-made.

## The keys

| Key | Where it is made | Where it lives | What it protects |
|---|---|---|---|
| Department key | On the HOD's computer, at setup | In memory on approved computers only, while logged in. Never on disk in readable form, never on the server. | Student names, reg numbers, grades, GPAs, transcripts, signatures, audit details |
| Device key pair | On each computer, the first time the app runs | Private half on that computer only, protected by the system keychain (macOS) or DPAPI (Windows) | Lets that computer open its copy of the department key |
| Server key | Once, when the server is set up | In the server's settings, never in the database | Account emails and names (the server must read emails to send login codes) |
| Recovery code | On the HOD's computer, at setup | Printed and kept by the HOD | A locked copy of the department key, for getting back in on a new computer |

## How a computer gets access

1. Someone logs in with their email and a 6-digit code. Only emails the HOD has added get a code. Any other email gets "Failed" and nothing is sent.
2. The first time a computer logs in, it is **waiting**. It can't see any data.
3. The HOD sees the request (who, which computer, when) and approves or rejects it.
4. Approving seals the department key for that one computer, on the HOD's own computer, using that computer's public key. The server passes the sealed key along but can't open it.
5. Revoking a computer ends its sessions at once and deletes its sealed key from the server.

## How data is encrypted

- **XChaCha20-Poly1305** for every value. Each value gets its own random number (nonce), so the same grade encrypted twice looks completely different.
- Every value includes a check (authentication tag). If a stored value is changed in any way, it refuses to decrypt instead of showing something wrong.
- Every value is **tied to its exact place**: which table, which row, which field. Copying one student's encrypted grade onto another student fails to decrypt.
- Every value starts with a small **version header**, so the method or the key can be upgraded later without breaking old data.
- To find a student by reg number without revealing it, rows carry a **keyed hash** (BLAKE2b). The same reg number always gives the same hash, but the hash can't be reversed or recomputed without the key.
- Each job uses its own key derived from the main key, so one exposed purpose key doesn't expose the others.

Speed: decrypting tens of thousands of values takes milliseconds on an ordinary laptop. A test checks that 20,000 values decrypt in well under two seconds.

## Login codes and sessions

- Codes are 6 random digits, valid for 10 minutes, usable once, with at most 5 wrong tries. At most 5 codes can be requested per email in 15 minutes.
- The server stores only a keyed hash of each code and each session token, so a copy of the database can't be used to log in.
- A session lasts up to 7 days on the same computer. Deactivating an account or revoking a computer takes effect on its very next request.

## Recovery

If every approved computer were lost, the data could not be decrypted by anyone. That is the point of the design. So at setup the HOD is shown a recovery code **once**, to print and keep safe.

- The recovery code is 128 random bits, written as 26 characters in groups of four. It avoids letters that look like digits.
- It is turned into a key with **Argon2id**, which is deliberately slow and memory-hungry to make guessing impractical. That key locks a copy of the department key, which is stored on the server.
- On a new computer, the HOD types the code. The department key is unlocked on that computer. The computer then proves it has the key with a value the server checks against a stored hash, without the server ever seeing the key or the code.

## What this does not protect against

- **An approved computer that is logged in.** Its user can see the data. Keep those computers locked when unattended and don't share accounts.
- **Email.** Login codes and notifications pass through the email provider (Resend). They contain no student details.
- **Sheet layouts sent to AI.** Planned for the importer: only header rows (course codes and column titles, no student data) are sent to Groq, and only when the app can't read a layout on its own.
- **Transcripts emailed to students.** Planned: the PDF passes through the server and the email provider on its way. It is not stored.

## Where the code is

All encryption is in `packages/crypto/src`, one file per job:

| File | Job |
|---|---|
| `create-main-keys.ts` | make the department key, read the server key |
| `derive-purpose-key.ts` | separate keys for separate jobs |
| `encrypt-text.ts`, `decrypt-text.ts` | encrypt and decrypt one value |
| `encrypted-value-format.ts` | the version header |
| `value-location.ts` | tying a value to its table, row and field |
| `create-data-locker.ts` | the everyday encrypt and decrypt, with key versions |
| `device-keys.ts` | each computer's key pair |
| `share-department-key.ts` | sealing the key for an approved computer |
| `recovery-code.ts`, `recovery-lock.ts`, `recovery-proof.ts` | the recovery code |
| `make-lookup-hash.ts` | finding values without revealing them |
| `secrets.ts` | login codes and session tokens |

The tests in `packages/crypto/src/tests` and `apps/api/src/tests` check each claim above. That includes refusing changed values, moved values, wrong keys and wrong recovery codes, and that no readable email or name is ever stored.
