import { databaseErrorCode } from "./database-error-code";

// postgres's code for "other rows still point at this one"
const foreignKeyViolation = "23503";

// true if a row couldn't be deleted because other rows still need it,
// e.g. a student who has results
export function isStillUsedError(error: unknown): boolean {
  return databaseErrorCode(error) === foreignKeyViolation;
}
