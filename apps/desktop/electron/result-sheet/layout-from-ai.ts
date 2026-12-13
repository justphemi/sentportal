import { readCourseCode, type SheetColumnGuess } from "@sentportal/shared";
import type { ResultSheetLayout } from "./result-sheet-layout";

// turns the ai's guess about each column into a layout. the rows the
// students start on always come from the sheet itself (the first reg
// number), never from the ai. a guess for a column that doesn't exist, or
// a course code that isn't one, is dropped.
export function layoutFromAi(
  guesses: readonly SheetColumnGuess[],
  found: Pick<ResultSheetLayout, "firstDataRow" | "regNumber" | "decimalPlaces">,
  width: number,
): ResultSheetLayout {
  const columnOf = (letters: string) => {
    let index = 0;
    for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64);
    return index - 1;
  };
  const usable = guesses.map((guess) => ({ ...guess, index: columnOf(guess.column) })).filter((guess) => guess.index >= 0 && guess.index < width);
  const first = (role: SheetColumnGuess["role"]) => usable.find((guess) => guess.role === role)?.index ?? null;
  const courses = usable.flatMap((guess) => {
    const code = guess.role === "course" && guess.courseCode ? readCourseCode(guess.courseCode) : null;
    return code ? [{ column: guess.index, code }] : [];
  });
  return {
    firstDataRow: found.firstDataRow,
    // the reg number column found from the values beats the ai's guess
    regNumber: found.regNumber,
    name: first("name"),
    previousGpa: first("previous-gpa"),
    gpa: first("gpa"),
    cgpa: first("cgpa"),
    courses: courses.sort((one, two) => one.column - two.column),
    decimalPlaces: found.decimalPlaces,
  };
}
