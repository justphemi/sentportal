import type { KeyChangeTable } from "@sentportal/shared";

// where every value encrypted with the department key lives. the field
// names are the ones the app encrypts each value under, so the app and
// the server agree on them without the server knowing what is inside.
type TableColumns = {
  readonly idColumn: string;
  readonly fields: Readonly<Record<string, string>>;
  readonly lookupColumn: string | null;
  // rows read at once; transcripts carry a whole pdf each
  readonly pageSize: number;
};

export const keyChangeColumns: Readonly<Record<KeyChangeTable, TableColumns>> = {
  department: {
    idColumn: "id",
    fields: { "current-session": "encrypted_current_session", signature: "encrypted_signature" },
    lookupColumn: null,
    pageSize: 1,
  },
  cohorts: { idColumn: "id", fields: { "entry-session": "encrypted_entry_session" }, lookupColumn: "entry_session_lookup", pageSize: 300 },
  students: { idColumn: "id", fields: { details: "encrypted_details" }, lookupColumn: "reg_number_lookup", pageSize: 300 },
  semester_results: { idColumn: "id", fields: { result: "encrypted_result" }, lookupColumn: "semester_lookup", pageSize: 300 },
  courses: { idColumn: "id", fields: { details: "encrypted_details" }, lookupColumn: "code_lookup", pageSize: 300 },
  sheet_layouts: { idColumn: "cohort_id", fields: { layout: "encrypted_layout" }, lookupColumn: null, pageSize: 300 },
  audit_log: { idColumn: "id", fields: { details: "encrypted_details" }, lookupColumn: null, pageSize: 300 },
  transcripts: { idColumn: "id", fields: { snapshot: "encrypted_snapshot", "signed-pdf": "encrypted_signed_pdf" }, lookupColumn: null, pageSize: 8 },
  transcript_returns: { idColumn: "id", fields: { comment: "encrypted_comment" }, lookupColumn: null, pageSize: 300 },
};

// every encrypted value starts with the same 3 bytes for one key version
// (format 1, then the version), which is exactly 4 characters of base64.
// so "is this value on the new key?" is a plain text check.
export function startOfValuesFor(keyVersion: number): string {
  return Buffer.from([1, (keyVersion >> 8) & 0xff, keyVersion & 0xff]).toString("base64url");
}
