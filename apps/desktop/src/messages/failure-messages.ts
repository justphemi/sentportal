import { commonFailureMessages, type CommonFailure } from "@sentportal/shared";

// the plain message a person sees for each failure reason. short, and says
// what to do next where there is something to do.
const messages: Record<string, string> = {
  // logging in
  "failed": "Failed",
  "too-many-requests": "Too many codes requested. Wait 15 minutes and try again.",
  "wrong-code": "That code isn't right.",
  "code-expired": "That code has expired or was already used. Request a new one.",
  "too-many-attempts": "Too many wrong tries. Request a new code.",
  "device-rejected": "This computer has been refused access. Ask the HOD.",

  // setup and recovery
  "already-set-up": "The department has already been set up.",
  "only-the-hod": "Only the HOD can do this.",
  "not-set-up": "The department hasn't been set up yet.",
  "incomplete-recovery-code": "Enter all 26 characters of the recovery code.",
  "wrong-recovery-code": "That recovery code isn't right.",
  "unreadable-recovery-key": "The saved recovery key can't be read. Contact the developers.",
  "wrong-proof": "That recovery code isn't right.",
  "cannot-open-department-key": "This computer can't open the department key. Ask the HOD to revoke and re-approve it.",

  // devices
  "device-not-found": "That device no longer exists.",
  "not-waiting": "That device has already been approved or rejected.",
  "not-approved": "That device isn't approved.",
  "cannot-revoke-this-device": "You can't revoke the computer you're using.",
  "invalid-device-key": "That device sent an invalid key. Reject it.",
  "not-unlocked": "This computer isn't unlocked yet. Log out and in again.",

  // advisors
  "invalid-email": "That isn't an email address.",
  "email-not-allowed": "That email isn't on the department's email domain.",
  "email-taken": "Someone already has that email.",
  "advisor-not-found": "That advisor no longer exists.",
  "advisor-deactivated": "That advisor is deactivated. Reactivate them first.",

  // classes and sessions
  "invalid-session": "Write the session like 2025/2026.",
  "class-exists": "That class has already been added.",
  "class-not-found": "That class no longer exists.",
  "changed-elsewhere": "This was changed on another computer in the meantime. The page now shows what is saved.",
  "class-has-students": "This class has students, so it can't be removed.",
  "session-not-set": "Set the current session first.",

  // class lists
  "file-too-big": "That file is too big to be a class list or result sheet.",
  "old-excel-file": "This is an old .xls file. Open it in Excel, save it as .xlsx, and choose that.",
  "not-a-spreadsheet": "Choose an Excel (.xlsx) or CSV file.",
  "empty-file": "That file has nothing in it.",
  "unreadable-file": "That file can't be read. Open it in Excel and save it again as .xlsx.",
  "no-file-open": "Choose the file again.",
  "invalid-columns": "Pick the reg number and name columns.",
  "same-column-twice": "Each column can only be used for one thing, and each course code only once.",
  "preview-out-of-date": "Choose the file again.",
  "reason-needed": "Write why you are making these changes.",
  "nothing-ticked": "Tick at least one line to save.",
  "nothing-to-save": "Tick at least one line to save.",
  "not-your-class": "That isn't your class.",
  "audit-does-not-match": "Something went wrong preparing the changes. Choose the file again.",
  "reg-number-taken": "One of these reg numbers was saved by someone else in the meantime. Choose the file again.",
  "student-not-found": "A student was removed by someone else in the meantime. Choose the file again.",
  "unreadable-student": "A saved student can't be read. Contact the developers before uploading.",
  "student-has-results": "A student you ticked for removal already has results, so they can't be removed.",

  // result sheets
  "session-not-studied": "This class didn't study in that session.",
  "unreadable-result": "Saved results can't be read. Contact the developers before uploading.",
  "no-reg-numbers-found": "No reg numbers were found in this sheet. Check that it's the result sheet.",
  "no-titles-to-send": "This sheet has no column titles above the students for the AI to read. Pick the columns yourself.",
  "ai-not-set-up": "The AI helper isn't set up. Pick the columns yourself.",
  "ai-unavailable": "The AI helper couldn't be reached. Pick the columns yourself, or try again later.",
  "invalid-layout": "Pick the reg number column, and write course codes like SEN 301.",
  "no-courses-chosen": "Give at least one column a course code.",
  "no-such-student": "That student isn't on this class list any more.",
  "nothing-changed": "Nothing was changed, so there is nothing to save.",
  "invalid-name": "Type the student's name.",
  "bad-typed-gpa": "A GPA must be empty or a number from 0 to 5.",
  "bad-typed-course-code": "Every line needs a course code like SEN 301.",
  "bad-typed-grade": "Every grade must be A, B, C, D, E or F.",
  "course-twice": "A course is listed twice.",
  "no-courses": "Add at least one course.",
  "course-not-found": "That course is no longer in the course list.",
  "title-needed": "Type the course title.",
  "no-results-yet": "This student has no results yet, so there is nothing to put on a transcript.",
  "unreadable-transcript": "This transcript can't be read on this computer.",
  "transcript-not-found": "That transcript is no longer there. Reload the page.",
  "already-changing": "The department key is already being changed.",
  "wrong-version": "The department key was changed elsewhere. Reload the page.",
  "devices-changed": "The list of approved computers changed. Try again.",
  "not-changing": "The key change has already finished.",
  "not-the-new-key": "Something went wrong encrypting with the new key. Try again; nothing was lost.",
  "unknown-field": "Something went wrong encrypting with the new key. Try again; nothing was lost.",
  "values-left": "Some values weren't changed to the new key yet. Try again; nothing was lost.",
  "unreadable-value": "A saved value couldn't be opened, so the key change stopped. Nothing was lost; every computer still has the old key.",
  "wrong-status": "This transcript was moved on by someone else in the meantime. Reload the page.",
  "comment-needed": "Write a comment for the advisor.",
  "no-signature": "Add your signature before signing transcripts.",
  "not-signed": "This transcript isn't signed yet.",
  "not-the-signed-pdf": "The PDF doesn't match the one that was signed, so it wasn't sent.",
  "email-not-sent": "The email couldn't be sent. Try again later.",
  "student-has-no-email": "The class list has no email for this student.",
  "signature-too-big": "The signature came out too big to keep. Try a photo with only the signature in it.",
  "signature-not-an-image": "That isn't a PNG or JPEG image.",
  "photo-too-big": "That photo is over 20 MB. Use a smaller one.",
  "no-ink-found": "No signature was found in that photo. Use a photo of dark ink on plain light paper.",
  "unreadable-course": "A course in the course list can't be read on this computer.",
  "results-already-saved": "Results for one of these students were saved by someone else in the meantime. Choose the file again.",
  "record-not-found": "Saved results were removed by someone else in the meantime. Choose the file again.",

  // the app itself
  "app-error": "Something went wrong in the app. Please try again.",
};

// turns a failure reason into a message for the screen
export function messageFor(reason: string): string {
  return messages[reason] ?? commonFailureMessages[reason as CommonFailure] ?? "Something went wrong. Please try again.";
}
