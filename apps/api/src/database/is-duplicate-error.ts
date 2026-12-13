import { databaseErrorCode } from "./database-error-code";

// postgres's code for "this would break a unique rule"
const uniqueViolation = "23505";

// true if a database error means the row clashed with one that already
// exists, e.g. two advisors with the same email
export function isDuplicateError(error: unknown): boolean {
  return databaseErrorCode(error) === uniqueViolation;
}
