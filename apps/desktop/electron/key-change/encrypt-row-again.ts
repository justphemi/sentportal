import { makeLookupHash, type DataLocker, type DepartmentKey, type EncryptedValue } from "@sentportal/crypto";
import {
  courseDetailsSchema,
  semesterKey,
  semesterResultSchema,
  studentDetailsSchema,
  type KeyChangeRow,
  type KeyChangeTable,
  type SessionName,
} from "@sentportal/shared";

// one row of a key change: each value opened with the old key and locked
// again with the new one, in the same place. lookup hashes are made from
// the key too, so they are made again from what the values say.

type Reencrypted = { ok: true; row: KeyChangeRow } | { ok: false; field: string };

// the lookup a table keeps, from the plain value it is made from
function lookupFor(table: KeyChangeTable, plain: Readonly<Record<string, string>>, newKey: DepartmentKey): string | null {
  switch (table) {
    case "cohorts":
      return plain["entry-session"] ? makeLookupHash(newKey, "entry-session", plain["entry-session"]) : null;
    case "students": {
      const details = studentDetailsSchema.safeParse(JSON.parse(plain["details"] ?? "null"));
      return details.success ? makeLookupHash(newKey, "reg-number", details.data.regNumber) : null;
    }
    case "semester_results": {
      const result = semesterResultSchema.safeParse(JSON.parse(plain["result"] ?? "null"));
      return result.success ? makeLookupHash(newKey, "semester", semesterKey(result.data.session as SessionName, result.data.semester)) : null;
    }
    case "courses": {
      const details = courseDetailsSchema.safeParse(JSON.parse(plain["details"] ?? "null"));
      return details.success ? makeLookupHash(newKey, "course-code", details.data.code) : null;
    }
    default:
      return null;
  }
}

// the locker must open both keys and lock with the new one (the higher
// version). a value that won't open stops the change, rather than being
// left behind on the old key.
export function encryptRowAgain(locker: DataLocker, newKey: DepartmentKey, table: KeyChangeTable, row: KeyChangeRow): Reencrypted {
  const values: Record<string, string | null> = {};
  const plain: Record<string, string> = {};
  for (const [field, value] of Object.entries(row.values)) {
    if (value === null) {
      values[field] = null;
      continue;
    }
    const location = { table, rowId: row.id, field };
    const opened = locker.decryptText(value as EncryptedValue, location);
    if (!opened.ok) return { ok: false, field: `${table} ${field}` };
    plain[field] = opened.value;
    values[field] = locker.encryptText(opened.value, location);
  }
  const lookup = lookupFor(table, plain, newKey);
  const needsLookup = table === "cohorts" || table === "students" || table === "semester_results" || table === "courses";
  if (needsLookup && lookup === null) return { ok: false, field: `${table} lookup` };
  return { ok: true, row: { id: row.id, values, lookup } };
}
