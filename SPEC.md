# SENTPORTAL: Software Engineering Transcript Portal

Draft spec, v0.12 (2026-12-13). A desktop app for the Department of Software Engineering, FUTO, that collects student results from the department's SharePoint result sheets and produces **unofficial transcripts** on the department letterhead, signed by the HOD.

---

## 1. Users and roles

| Role | Who | Can do |
|---|---|---|
| **HOD** (super admin) | Head of Department, exactly one | Everything. Add/remove advisors, assign them to cohorts, activate/deactivate them, **approve devices**, view every advisor's activity log, view and filter all results, advance the session, sign transcripts, send transcripts to students. |
| **Class Advisor** | Up to 5, one per cohort | Upload their class list, import result sheets for their cohort, edit results (with a reason), generate transcripts and submit them to the HOD for signing. Sees only their own cohort. |

## 2. Login and device approval

1. The login screen has one field: email.
2. If the email is not one the HOD has added, or the account is deactivated, the app shows **"Failed"** and **no email is sent**.
3. If the email is known, a 6-digit code is emailed. It expires after 10 minutes and allows 5 attempts. Requests are rate-limited per email and per device.
4. **The first time a device logs in, it must be approved by the HOD.** The device shows "Waiting for approval" and the HOD sees the request in the app (email, device name, operating system, time). The HOD approves or rejects it.
5. Once approved, that device can log in with email and code from then on. The HOD can see every approved device and revoke any of them.
6. The HOD's own first device is set up with a one-time setup step (see §7.4).

## 3. Core concepts

- **Cohort**: a set of students identified by their **entry session**, e.g. `2022/2023`. A cohort never changes its identity.
- **Current session**: a single department setting, e.g. `2025/2026`.
- **Level**: computed, not stored: `level = (years between entry session and current session + 1) × 100`. Above 500 means **Graduated**.
- **Advance Session** (HOD only, with confirmation): moves the current session forward by one year. Every cohort moves up a level, the 500-level cohort becomes Graduated, and a new 100-level cohort is created and waits for its advisor and class list.
- **Student**: identified by **reg number**, which never changes. The name comes from the class list; if the result sheet spells it differently, the class list wins.

## 4. Getting data in

All file processing happens **on the user's computer**. Uploaded files are read, cleaned and shown for confirmation, then only the confirmed data is encrypted and saved. **Files are never stored**, locally or on the server.

### 4.1 Class list (Excel upload, per cohort)
- Expected columns: Reg No, Full Name, optional Email (used to send the transcript to the student).
- The app detects the columns and the advisor can correct the mapping.
- **First upload:** a preview of every row, with duplicates and blank rows flagged, then Save.
- **Uploading again:** the app compares the new list with what is saved and shows:
  - new students (in the file, not saved)
  - changed students (e.g. name or email differs)
  - missing students (saved, not in the file)
- Each line has a checkbox. The advisor ticks what to apply, or uses **Apply all**. Missing students are never removed unless ticked.
- Built as follows:
  - Files are read on the computer and never uploaded or saved. Excel `.xlsx` and `.csv` are accepted. An old `.xls` file is refused with a message to save it as `.xlsx` first.
  - The app finds the column titles even below a few heading lines, and handles a name in one column or split over surname, first name and other names. With no titles it guesses from the values. The advisor can always correct the columns.
  - Rows that can't be used are listed by their Excel row number with the reason: no reg number, not a reg number, a reg number Excel has rounded, no name, a repeated reg number, or a reg number already in another class. A bad email keeps the student without the email.
  - A reg number belongs to one student in the whole department.
  - **Apply all** saves every new and changed student. Missing students are removed only when ticked.
  - One reason covers each save, and each change gets its own audit entry with the student before and after.
  - A class with students can't be removed.

### 4.2 Result sheet (Excel upload, per cohort per semester)
The SharePoint sheet is already accurate and calculated. **We extract it as is and recalculate nothing.**

Known layout, **one row per student**:

```
Name | Reg No | <COURSE 1> | <COURSE 2> | ... | <COURSE n> | Prev GPA | Current GPA | CGPA
```

1. The advisor picks **session and semester** (the level is implied by the cohort) and uploads the downloaded sheet.
2. **Find the layout.** The app works out which row is the header, which columns hold Name and Reg No, which hold previous GPA, GPA and CGPA, and which are courses. It does this in two ways:
   - **Rules first**: headers that look like course codes (`SEN 301`, `SEN301`, `GST 111`), reg-number patterns in a column, words like "Name", "Reg", "GPA", "CGPA".
   - **AI as a helper** when the rules aren't confident, e.g. merged header cells or an unfamiliar layout. Only the **header rows** (column titles, no student rows) are sent through our API to Groq (`openai/gpt-oss-120b`), which returns the layout as structured JSON. See §4.3.
   
   Either way, the advisor sees the detected layout and confirms or fixes it. The confirmed layout is remembered for the next upload.
3. **Extract.** The values themselves are always read by plain code, cell by cell, using the confirmed layout. AI never reads or writes a grade.
4. **Clean.** Trim spaces, normalise reg numbers and course codes (case, spacing), normalise grades to `A`–`F`, and flag anything else.
5. **First upload for that semester:** preview of every student's row, with invalid cells and unknown reg numbers flagged, then Save.
6. **Uploading again:** a cell-by-cell comparison with what is saved (old value next to new value). Each change has a checkbox; the advisor ticks what to apply, or uses **Apply all**.
7. Built as follows:
   - The advisor picks the session (only sessions the class has studied in, each with its level) and the semester, then uploads. Files are read on the computer and never uploaded or saved.
   - The rules find the reg number column from the values, and the other columns from their titles, including titles split over two rows. The layout step shows every column with its first value; the advisor can change any of it, and gives course columns their codes.
   - When the rules can't find the GPA, CGPA or any course, the advisor is offered **Find columns with AI**. Only the rows above the first student are sent, and only rows with no reg number or grade in them, at most ten. The AI's answer fills the form; the advisor still checks it. Without a Groq key, or if Groq can't be reached, the advisor sets the columns by hand.
   - The confirmed layout is remembered per class: the title of each column, the code given to each course column whose title isn't a code, and the GPA decimal places.
   - Grades must be A to F (case is ignored). GPA values are kept as text, rounded to the sheet's decimal places the way Excel shows them (4.125 shows as 4.13). A blank grade means the student didn't take that course.
   - A row with any unreadable grade or GPA is skipped whole, with the reason, so a student is never saved with part of their results. The same goes for a reg number that isn't on the class list, a repeated reg number, and grades with no reg number. Totals and signature lines at the bottom are passed over.
   - A name that differs from the class list is pointed out, in case the wrong column was picked. Results are saved under the class list's name.
   - Changes are ticked per student, with each changed value shown with what it was. Students with saved results who aren't on the new sheet are left as they are.
   - One reason covers each save, and each student's record gets its own audit entry with the results before and after.
   - A student who has results can't be removed from the class list.

Our job is only to extract what the sheet shows and store it. Grades, GPA and CGPA are stored exactly as the sheet has them, nothing is recalculated or interpreted. A reg number on the sheet that isn't on that cohort's class list is flagged in the preview and not saved.

### 4.3 AI for reading sheet layouts (Groq)
- **Why only headers**: student names, reg numbers and grades never leave the department's devices in readable form (§7). The header rows have no personal data, are a few hundred tokens, and fit easily in Groq's free tier.
- **Why AI never extracts the values**: a language model can occasionally skip or mix up a cell. For a transcript one wrong grade is unacceptable, so values are read by code that either reads a cell correctly or flags it.
- Groq's chat API takes text, not Excel files, so the app turns the header rows into plain text first.
- The Groq API key is kept in the API server's settings, never inside the desktop app.
- If Groq is unavailable or the free limit is reached, the advisor sets the layout by hand. Uploading never depends on AI.

### 4.4 Course list
Sheets only have course codes, but a transcript needs course titles, and a code can change or be reused at a different level.

- Every course code found in an upload is added to the **course list** automatically, with the session and level it was seen in.
- Advisors and the HOD fill in each course's **title** (and units, if needed, see §14). Uploads flag any course code that has no title yet.
- Because a code can mean different courses over the years, a title is attached to a **code for a range of sessions**. Changing a title later doesn't rewrite older transcripts unless the person editing chooses to apply it to earlier sessions.
- Title changes are audited like any other edit.
- Built as follows: every saved sheet, and every semester added by hand, adds its new course codes, each code once, with the session and level it was first seen in. The Courses page lists them with their titles. A title is set from a chosen session onwards: titles for earlier sessions stay, later ones are replaced. A result sheet's preview names the courses with no title for that session. Each title change needs a reason and is audited, and the page shows that history. Units are not built yet (§14).

## 5. Editing records

- Two ways to change data: **upload again** (§4, changes picked from the comparison) or **edit by hand** on a student's record: add a course result, change a grade, remove a course result, change previous GPA / GPA / CGPA for a semester.
- **Every change requires a reason.** For an upload, one reason covers the whole batch of ticked changes.
- Every change writes an append-only audit entry: who, when, what, old value, new value, reason, and whether it was a hand edit or an upload.
- A student's record shows its change history. The HOD sees every audit entry; an advisor sees their own cohort's.
- Built as follows:
  - A student's page (reached from Students) shows every semester's results exactly as saved, with each course's title for that session.
  - Name and email can be changed by hand. The reg number is the student's id and can't be changed by hand.
  - Any semester can be changed by hand: grades changed, courses removed or added, previous GPA, GPA and CGPA typed. Nothing is worked out; values are saved as typed, from 0 to 5.
  - A semester the class studied but has no results for can be added by hand. Its level comes from the class.
  - Every hand change needs a reason. The audit entry keeps the whole before and after, and the history shows each difference ("SEN 301: B was A").
  - The History page lists every change to a class's list and results, newest first, with who, what, why and whether it was an upload or a hand edit.
  - A change made from an old copy is refused ("changed on another computer").

### 5.1 Activity log
Separate from the audit log (which records data changes and their reasons), the activity log records **everything each user does** in the app:

- logged in, logged out, app opened, app closed, idle, came back
- time spent in the app per visit (the app sends a small heartbeat every minute while open, so the duration is known even if the app is closed abruptly)
- viewed a student's record, viewed a cohort, searched, filtered, exported
- uploaded a class list or result sheet, saved, edited, removed
- generated, submitted, signed, returned or sent a transcript
- device requested, approved or revoked

Each entry: who, which device, when, the action, and the details (which student, which file name, which changes), with the details encrypted under the department key.

- Actions done offline are kept on the device and uploaded when it reconnects, with their original times.
- The log is append-only. Nobody, including the HOD, can edit or delete entries from the app.
- **Only the HOD can see it**, and it is not in the main navigation. It is reached from the HOD's settings, shows one line per action, and each line opens to its full detail. It can be filtered by advisor, date and action.
- Advisors should be told the app records their activity, e.g. a single line on first login. It's fairer and it protects the department if the log is ever relied on.
- Built so far:
  - The server records logins, codes, device requests and approvals, admin changes, saved class lists and results, course title changes and AI layout requests.
  - The HOD reaches the Activity page from a link on Home. It is not in the menu, and the server refuses it to anyone else.
  - It shows one line per action, with who, which computer and the details. Class, course, person and computer ids are shown by name.
  - It can be filtered by person and by dates.
  - The advisor's Home says the HOD can see their activity.
  - Not built yet:
    - app opened or closed, idle, the heartbeat and time spent;
    - viewed, searched, filtered and exported;
    - the offline queue;
    - the filter by action;
    - details encrypted under the department key (they are under the server key now, and hold only ids and counts).

## 6. Viewing and filtering (HOD: department-wide; advisor: own cohort)

Filters: cohort / entry session, current level, session, semester, course code, grade, CGPA range, graduated or not, plus search on name and reg number. Results can be exported to Excel.

Because the data is encrypted (§7), filtering and search run in the app on the decrypted data. At this department's size (a few thousand students over the years, tens of thousands of grades) that is instant.

Built as follows:
- The Students page loads every class this person can see and filters in the app.
- Filters: class, standing (level or graduated), session, semester, course code, grade, a CGPA range, and a search on name or reg number.
- Session, semester, course and grade pick which semesters count. The CGPA range is checked on the latest semester that counts.
- Export to Excel writes one row per student per counted semester, with a column per course. Every cell is text, so reg numbers and GPA values stay exactly as saved.
- The table draws the first 500 rows. The count and the export cover all of them.

## 7. Encryption and security

Every piece of department data in the database is encrypted. The server and the database only ever hold ciphertext for student data, so a leaked database, a leaked backup, or anyone with access to Neon sees nothing readable.

### 7.1 What is encrypted, and with which key

| Data | Encrypted with | Who can decrypt |
|---|---|---|
| Students (names, reg numbers, emails), results (grades, GPA, CGPA, course codes), cohorts, audit reasons and old/new values, transcripts, the HOD's signature, the letterhead | **Department key**, in the app (end-to-end) | Only approved devices. The server cannot. |
| Account emails and names, device names | **Server key**, held only in the API's environment, never in the database | The API, because it has to send login codes and notification emails |
| Login codes, session tokens | One-way hashed | No one |

The only things stored in readable form are random IDs, timestamps, roles, active/approved flags, and which cohort a row belongs to (a random ID). These carry no student or academic information but let the server enforce permissions.

### 7.2 How it works
- **Primitives**: libsodium, a widely used and independently audited library. Data is encrypted with **XChaCha20-Poly1305** (authenticated: tampered data fails to decrypt instead of decrypting to garbage). Keys are shared with **X25519 sealed boxes**. No home-made cryptography.
- **Department key**: one random 256-bit key, created on the HOD's computer during setup. It never leaves an approved device in readable form.
- **Each device** creates its own key pair when it is installed. The private key stays on that device, protected by the operating system's keychain (Electron `safeStorage`).
- **Device approval is also key delivery**: when the HOD approves a device, the HOD's app encrypts the department key for that device's public key. Only that device can open it. The server passes it along without being able to read it.
- **Lookups without revealing data**: to match reg numbers and avoid duplicates, rows also carry a keyed hash (HMAC) of the reg number. The server can match equal values but cannot reverse them.
- **Recovery code**: the department key is also encrypted with a key derived from the recovery code using **Argon2id** (the current standard for turning a secret phrase into a key, built to resist guessing).
- **In transit**: HTTPS on top of all of the above.
- **Every encrypted value carries a small header**: format version, key version and a random nonce. This means the method or the key can be upgraded later without breaking old data.
- **Each value is tied to its place**: the row ID and field name are bound into the encryption as associated data. A value copied from one student or field into another fails to decrypt instead of quietly showing the wrong grade.

### 7.2.1 Speed
XChaCha20-Poly1305 runs at hundreds of megabytes per second on an ordinary laptop. The whole department's results are a few megabytes, so decrypting everything takes milliseconds. The app decrypts once when data loads and keeps it in memory while unlocked, so browsing, filtering and search have no encryption delay. Encrypting a save of a few hundred values takes well under a millisecond.

### 7.2.2 Kept open and easy to check
All encryption lives in one small folder (`packages/crypto`), with one file per job (create a key, encrypt a value, decrypt a value, share a key with a device, open a shared key, recovery code), plain comments, and tests that prove each one: round trips, tampered data refused, wrong key refused, value moved to another field refused. A `SECURITY.md` explains the whole design in plain language for the HOD or anyone reviewing it.

### 7.3 Revoking access
- Deactivating an advisor or revoking a device takes effect immediately: the API refuses every request from it.
- Because a revoked device has seen the department key, the HOD can also **rotate the key**: the HOD's app creates a new key, re-encrypts all data and re-shares the new key with the remaining approved devices. This takes seconds to minutes at this data size.
- Built as follows: **Change the department key** on the Devices page. The new key is sealed for every approved device and kept aside on the server; while the change runs, the server refuses every other request ("The HOD is changing the department key"). The HOD's app reads every encrypted value table by table, encrypts it again with the new key in the same place, and remakes the lookup hashes. The server checks each value carries the new key's version, and finishing is refused while any value is left on the old one. Finishing gives every device its new key and replaces the recovery code, which is shown once. Until then every device still has the old key, so if the app is closed halfway, nothing is lost and **Finish changing the key** carries on with the same new key. Apps send the key version they hold, and the server refuses saves from one still holding an old key; that app opens the new key by itself.

### 7.4 Recovery
If the department key were lost from every device, the data could not be recovered. Nobody can, including us. So during setup the HOD's app shows a **recovery code** (26 characters in groups of four) once, to print and keep safe, like a bank's recovery sheet. With it, the HOD can restore access on a new computer.

### 7.5 Honest limits, stated up front
- Data is readable on an approved device while it is logged in. Security of the data therefore also depends on those computers being locked and not shared.
- When a transcript is emailed to a student, the PDF passes through the API and the email provider to reach the student. It is not stored by us.
- Login emails and notifications pass through the email provider (Resend). They contain no student details.
- Sheet header rows (course codes and column titles, no student data) are sent to Groq when the rules can't read a layout on their own.
- The verify page tells anyone with a serial whether it was signed and when. Serials count up, so someone could tell roughly how many transcripts have been made. It never shows student details.

## 8. Transcripts

### 8.1 Generation (offline)
- An advisor or the HOD picks a student. The app assembles every semester on record, in order, on the **department letterhead** with the FUTO and department logos: student details, then each session/semester with course codes and grades, GPA and CGPA per semester, and the final CGPA.
- Checks before generating: missing semesters, a student missing from the class list. These show as warnings; the user can still generate.
- The PDF is produced on the computer (HTML → Electron `printToPDF`), with no internet needed.
- Each transcript gets a **serial number** and stores an encrypted snapshot of the data it was built from.
- Built as follows:
  - A student's page has a Transcript section. It lists the warnings first: semesters the class studied with no results saved, courses with no title for the session they were taken in, and semesters with no GPA or CGPA. None of them stop a transcript being made. A student with no results at all can't have one.
  - "Make transcript" freezes the record as a snapshot: every semester in order, each course's title for that session, and the GPA values exactly as saved. The final CGPA is the latest semester's CGPA as saved; nothing is worked out. The app encrypts the snapshot with the department key, and the server keeps it and gives the next serial, e.g. `SEN-2026-000001`. Serials never repeat.
  - The PDF is drawn on the computer from the snapshot in a hidden window that runs no scripts and can load nothing from outside, then saved where the person chooses. It is never sent to the server. Every transcript made is listed with its serial, date and maker, and its PDF can be saved again.
  - The **letterhead is a placeholder** until the real one arrives: the university and department names in text and two plain round marks standing in for the logos. It lives in one file, `apps/desktop/electron/transcript/placeholder-letterhead.ts`, so the real letterhead and logos can be swapped in there without touching anything else. The snapshot doesn't hold the letterhead, so a PDF saved again after the swap uses the new one.
  - Credit units are not on transcripts yet (§14, question 3).
  - "Made a transcript" is recorded in the activity log with the serial.

### 8.2 Workflow
```
Draft ──(advisor: Submit to HOD)──► Awaiting signature ──(HOD: Sign)──► Signed ──(HOD: Send)──► Sent
                                         └──(HOD: Return with comment)──► Draft
```
- **Submit to HOD** emails the HOD a link like `sentportal://transcripts/<id>`, which opens the desktop app on that transcript. The app also has an "Awaiting signature" list in case the link doesn't open. The email contains no student details.
- **Signature**: the HOD draws or uploads their signature once; it is stored encrypted. Signing stamps the signature, the date, the serial and a **QR code** onto the PDF.
- **Verification**: the QR code opens `https://<our-domain>/verify/<serial>`, which shows whether that serial was signed, when, and the PDF's fingerprint. It shows no student details (the server can't read them), so the verifier compares the fingerprint and serial with the document in hand.
- **Send to student**: if the student has an email on the class list, the HOD can email them the signed PDF with one click. Printing for a wet signature is always available.
- The HOD can also generate and sign directly, without a submission.
- Built as follows:
  - Making a transcript opens its own page; every transcript is also listed under Transcripts. The HOD sees what is waiting for their signature first, an advisor sees what is waiting and their drafts.
  - **Submit to HOD** moves a draft to "waiting for signature" and emails the HOD a `sentportal://transcripts/<id>` link with no student details. The link opens the app on that transcript. If the email fails, it is still submitted.
  - **Return with a comment** sends it back as a draft; the comment is encrypted with the department key and shown on the transcript's page, and whoever submitted it is emailed a link. A transcript shows the record as it was when it was made, so after a fix the advisor makes a new one.
  - **Signature**: the HOD draws it in a box, or chooses a photo or scan of it on paper (PNG or JPEG, up to 20 MB), on the Signature page, reached from Transcripts. For a photo, the app takes out the paper on the computer: each pixel is compared with the brightness around it, so shadows and uneven light don't count as ink. It then crops to the ink and keeps a small see-through PNG, which goes on the signature line of every transcript the HOD signs. A **Turn it** button fixes a sideways photo. It is stored encrypted with the department key. Signing without one is refused with a link to add it.
  - Every transcript made is kept, signed or not; nothing replaces or deletes one. The student's page lists all of theirs, newest first.
  - **Sign** (after one confirmation) draws the PDF on the computer with the signature, the date and a QR code for `<api address>/verify/<serial>`, then sends the server the PDF encrypted with the department key and its SHA-256. The signed PDF is kept, so every later copy, the emailed one and the verified one are the exact file that was signed.
  - **Verify** is a public page on the API. For a signed serial it shows the date it was signed and the fingerprint, and anyone holding the PDF can choose it on the page to check it matches. The file is checked in their browser and never uploaded. An unknown or unsigned serial shows "Not a signed transcript". The page runs only its own script and loads nothing else.
  - **Email to the student** (after one confirmation) uses the student's email on the class list now. The server only sends a PDF whose SHA-256 matches the signed one, keeps no copy, and marks it sent. The email gives the serial and the verify address. With no email on the class list, the HOD saves the signed PDF instead.
  - Each step is in the activity log. Only the HOD can return, sign or send; the server refuses anyone else.
  - The verify address comes from the API's `PUBLIC_URL` (for links in emails) and the app's `SENTPORTAL_API_URL` (for the QR code); both must be the API's public address. The domain is still to decide (§14).

## 9. HOD administration

- Add / edit / deactivate / reactivate advisors and assign each to a cohort.
  - A class has at most one advisor and an advisor at most one class. Giving a class to an advisor who already has one moves them.
  - Deactivating logs the advisor out on every computer at once. They keep their class and approved computers, so reactivating is one step.
  - A class added by mistake can be removed. Once students exist, a class with students won't be removable.
  - The current session can be corrected without adding or removing classes. Advancing works out the next session in the HOD's app, adds the new 100 level class in the same step, and can't happen twice from a double click or two computers at once.
- **Device requests and approved devices**: approve, reject, revoke.
- **Activity log** (§5.1), reached from settings.
- **Notifications**: transcripts awaiting signature, device requests.
- Department settings: current session, letterhead, signature, key rotation.

## 10. Design

A plain, flat, functional tool made for this department, not a showcase.

- **Colours**: white, black and FUTO green, nothing else. Taken from futo.edu.ng:
  - Primary green `#0A993A`
  - Dark green `#044111` (hover and active states)
  - Text `#0D0D0D`
  - Background `#FFFFFF`, subtle surfaces and borders `#F2F2F2`
- **No** gradients, icons, badges, shadows, italics, em dashes, decorative illustrations or emoji.
- **No** title-and-subtitle blocks on every card or section, and no page descriptions. Labels say what a thing is in a word or two.
- Branding: the FUTO logo and the Department of Software Engineering logo, and the name "SENTPORTAL". Nothing else.
- The login page is the logo, the name, an email field and a button.
- Flat, responsive layout. Tables for data, plain text buttons, clear focus states, keyboard-friendly.

## 11. Architecture

```
┌──────────────── Desktop app (Electron) ────────────────┐
│  UI: Next.js (static export) + React                  │
│  Excel parsing, cleaning, comparison: on the device   │
│  Encryption and decryption: on the device (libsodium) │
│  Local cache: SQLite holding ciphertext only          │
│  PDF generation and signing: on the device            │
│  Deep link handler: sentportal://                     │
└───────────────────────────┬───────────────────────────┘
                            │ HTTPS (session token + approved device)
┌───────────────────────────▼───────────────────────────┐
│  API (small TypeScript server, e.g. Hono on Vercel)   │
│  login codes · device approval · permissions          │
│  stores and returns ciphertext · audit · email        │
│  /verify page                                         │
└───────────────────────────┬───────────────────────────┘
                     ┌──────▼──────┐
                     │ Neon        │  Postgres, ciphertext only
                     └─────────────┘
```

- The app never connects to Neon directly; the database credentials live only in the API.
- **Writes need internet** in v1: uploads, edits, admin, submit and sign. Browsing cached data and generating and printing transcripts work offline.

**Stack**: TypeScript throughout · monorepo (`apps/desktop`, `apps/api`, `packages/shared`) · Drizzle ORM + Neon · Zod schemas shared by app and API · libsodium · SheetJS for Excel parsing · Groq (`openai/gpt-oss-120b`) for sheet layouts only · Resend for email · Vitest for tests · electron-builder for the Windows (and macOS) installer · `better-sqlite3` for the local cache.

## 12. Data model (first cut)

Columns marked *(enc)* are ciphertext under the department key, *(srv)* under the server key, *(hmac)* a keyed hash for matching.

- `users` (id, email *(srv)*, email_lookup *(hmac)*, name *(srv)*, role, active)
- `devices` (id, user_id, name *(srv)*, public_key, status `pending|approved|revoked`, wrapped_department_key, approved_by, approved_at, last_seen)
- `login_codes` (email_lookup, code_hash, expires_at, attempts)
- `auth_sessions` (token_hash, user_id, device_id, expires_at)
- `department` (current_session *(enc)*, hod_signature *(enc)*, key_version, changing_to_version, recovery); `devices` also keeps pending_shared_key during a key change; the letterhead is a file in the app for now (§8.1)
- `cohorts` (id, entry_session *(enc)*, status)
- `advisor_assignments` (user_id, cohort_id)
- `students` (id, cohort_id, reg_no_lookup *(hmac)*, data *(enc)*: reg no, name, email)
- `semester_results` (id, student_id, cohort_id, semester_lookup *(hmac of session and semester)*, data *(enc)*: session, semester, level, prev GPA, GPA, CGPA, course results); one per student per semester
- `courses` (id, code_lookup *(hmac)*, updated_at, data *(enc)*: code, first seen session and level, titles each with the session it starts from)
- `sheet_layouts` (cohort_id, data *(enc)*: confirmed column layout)
- `audit_log` (id, actor_id, at, action, cohort_id or none, student_id, course_id, data *(enc)*: before, after, reason, source)
- `activity_log` (id, user_id, device_id, at, action, data *(enc)*: details)
- `notifications` (id, user_id, kind, read_at, created_at, data *(enc)*: details)
- `transcripts` (id, serial_number, cohort_id, student_id, status `draft|awaiting-signature|signed|sent`, made_by, made_at, submitted_by, submitted_at, signed_by, signed_at, pdf_hash, sent_at, encrypted_snapshot *(enc)*, encrypted_signed_pdf *(enc)*)
- `transcript_returns` (id, transcript_id, returned_by, returned_at, encrypted_comment *(enc)*)

## 13. Build order

1. **Foundation** (built): monorepo, Neon schema, API, login by email code, device keys and **device approval**, HOD setup with recovery code, Electron shell, deep link registration, the design system.
2. **HOD admin** (built): advisors, cohorts, assignments, activate/deactivate, devices, current session and Advance Session.
3. **Class list upload and re-upload comparison** (built).
4. **Result sheet upload and re-upload comparison** (built; to be checked against a real sheet).
5. **Browse, filter, hand edits with reasons, audit log views** (built; the activity log's view and app-use events are listed in §5.1).
6. **Transcript PDF on the letterhead**, offline (built, on a placeholder letterhead until the real one is swapped in, §8.1).
7. **Submit → email → deep link → sign → verify → send to student** (built).
8. Key rotation (built), installers for Windows, Mac and Linux built by GitHub Actions (built), auto-update (not yet).

## 14. Open questions

1. **A sample result sheet** with fake names and reg numbers, or a screenshot of its header rows. The AI helper makes the importer tolerant of layouts, but one real example is still the best test.
2. **One sheet per semester** per class, or one per session?
3. Should the transcript show **credit units** as well as titles? If so, are units in the sheet, or entered in the course list?
4. **Class list** columns: does it include student emails?
5. **Letterhead**, FUTO logo and department logo files, and a past transcript if one exists. A placeholder is in place (§8.1); someone else will swap in the real one.
6. **Domain**: answered. Email is sent from `no-reply@heysomto.com` (verified in Resend). Still to decide: the address of the transcript verify page. It is the API's public address (`PUBLIC_URL`) plus `/verify/<serial>`.
7. **Students who don't graduate with their cohort**: what happens to them at Advance Session?
8. **Groq API key**, when we reach the importer.

## 15. Code standards

The code should be easy for anyone on the team to read, follow and debug.

### 15.1 One file per thing
- Every component, every feature task and every distinct job gets **its own file**. A file does one thing and its name says what.
- Code is grouped **by feature**, so everything about one feature sits in one folder:

```
apps/desktop/src/features/class-list/
  read-class-list-file.ts        # turns an uploaded file into raw rows
  find-class-list-columns.ts     # works out which column is which
  clean-class-list-rows.ts       # trims and normalises every row
  compare-class-lists.ts         # new / changed / missing against what is saved
  save-class-list-changes.ts     # encrypts and saves the ticked changes
  class-list-types.ts            # the types this feature uses
  ClassListUpload.tsx            # the upload screen
  ClassListComparison.tsx        # the comparison table with checkboxes
  compare-class-lists.test.ts
```

- Shared building blocks live in `packages/shared` (types and schemas) and `packages/crypto` (encryption). The API mirrors the same layout: one file per route, one file per database query.

### 15.2 Names
- Function and variable names read like plain English: `sendLoginCode`, `findStudentByRegNumber`, `compareClassLists`, `isValidGrade`, `waitingForApproval`.
- No abbreviations that need explaining (`regNumber`, not `rn`; `student`, not `s`).

### 15.3 Comments
- A short comment above every function, plus one above any line whose reason isn't obvious.
- **All lowercase**, short, written like a person explaining it to a colleague. They say why, not just what:

```ts
// a reg number can be typed with spaces or lowercase letters,
// so we clean it before comparing it with anything
export function cleanRegNumber(rawRegNumber: string): RegNumber {
```

### 15.4 Types
- TypeScript in **strict** mode, plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. **No `any`.**
- Every boundary is checked with a Zod schema, and the types come from the schemas: uploaded files, API requests and responses, and data after decryption.
- **Branded types** for values that must not be mixed up: `RegNumber`, `CourseCode`, `Grade`, `SessionName` (e.g. `2024/2025`), `EncryptedValue`. Passing an encrypted value where a plain one is expected, or a course code where a reg number is expected, fails to compile.
- Functions that can fail return a typed result (`{ ok: true, value } | { ok: false, reason }`) instead of throwing, so every caller has to handle the failure.

### 15.5 Every case handled
- Empty files, wrong file types, missing columns, duplicate reg numbers, blank cells, unexpected grades, lost internet mid-save, expired login, revoked device, a deactivated advisor still logged in: each has a defined behaviour and a plain message for the user.
- Saves are all-or-nothing: either every ticked change is saved, or none is.
- Tests cover the parts where a mistake would be costly: encryption, sheet reading, comparison, level calculation and transcript assembly.
