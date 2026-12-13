import type { Branded } from "../branded";

// a course code, always written as letters, one space, then the number:
// "SEN 301", "GST 111", "MTH 101B"
export type CourseCode = Branded<string, "CourseCode">;

// two to four letters, an optional space or dash, three digits and an
// optional letter, at the start of the text. anything after it, like the
// units in "SEN 301 (3)" or "SEN301/3", is ignored.
const courseCodeShape = /^([A-Za-z]{2,4})\s*-?\s*(\d{3}[A-Za-z]?)(?![0-9A-Za-z])/;

// reads a course code from a column title or something typed.
// returns null if the text doesn't start with one.
export function readCourseCode(text: string): CourseCode | null {
  const match = text.trim().match(courseCodeShape);
  if (!match?.[1] || !match[2]) {
    return null;
  }
  return `${match[1].toUpperCase()} ${match[2].toUpperCase()}` as CourseCode;
}
