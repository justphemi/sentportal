import type { RegNumber, SemesterResult } from "@sentportal/shared";
import type { SheetStudent } from "./read-result-sheet";

// a student on the class list, with their saved results for the semester
export type ClassStudent = {
  readonly studentId: string;
  readonly regNumber: RegNumber;
  readonly name: string;
  readonly saved: SavedRecord | null;
};

export type SavedRecord = {
  readonly recordId: string;
  readonly result: SemesterResult;
  readonly updatedAt: string;
};

// one value that differs, e.g. { what: "SEN 301", from: "B", to: "A" }.
// null means the value isn't there on that side.
export type ResultDifference = { readonly what: string; readonly from: string | null; readonly to: string | null };

export type ComparedResults = {
  // on the sheet, nothing saved yet for this semester
  readonly added: readonly { readonly student: ClassStudent; readonly sheet: SheetStudent; readonly result: SemesterResult }[];
  readonly changed: readonly {
    readonly student: ClassStudent;
    readonly saved: SavedRecord;
    readonly result: SemesterResult;
    readonly differences: readonly ResultDifference[];
  }[];
  readonly unchanged: number;
  // on the sheet but not on the class list; never saved
  readonly notOnClassList: readonly SheetStudent[];
  // the sheet's name differs from the class list's; saved, but shown
  readonly namesDiffer: readonly { readonly sheet: SheetStudent; readonly listedName: string }[];
  // saved for this semester but not on the sheet; left as they are
  readonly notInFile: number;
};

// names are compared without case, spaces, dots or order, so
// "OKAFOR Chinedu J." and "Chinedu Okafor J" count as the same
function sameName(first: string, second: string): boolean {
  const words = (name: string) => name.toUpperCase().replace(/[^A-Z\s]/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");
  return words(first) === words(second);
}

// every value of one semester's results that differs between two versions
export function differencesBetween(before: SemesterResult, after: SemesterResult): ResultDifference[] {
  const differences: ResultDifference[] = [];
  const gradeBefore = new Map(before.courses.map((course) => [course.code, course.grade]));
  const gradeAfter = new Map(after.courses.map((course) => [course.code, course.grade]));
  const codes = [...new Set([...gradeBefore.keys(), ...gradeAfter.keys()])];
  for (const code of codes) {
    const from = gradeBefore.get(code) ?? null;
    const to = gradeAfter.get(code) ?? null;
    if (from !== to) differences.push({ what: code, from, to });
  }
  const fields = [
    ["Previous GPA", before.previousGpa, after.previousGpa],
    ["GPA", before.gpa, after.gpa],
    ["CGPA", before.cgpa, after.cgpa],
  ] as const;
  for (const [what, from, to] of fields) {
    if (from !== to) differences.push({ what, from, to });
  }
  // the same grades in a different order still count as a change, because
  // the transcript lists courses in the sheet's order
  if (differences.length === 0 && before.courses.map((course) => course.code).join() !== after.courses.map((course) => course.code).join()) {
    differences.push({ what: "Course order", from: null, to: null });
  }
  return differences;
}

export function compareResults(
  classList: readonly ClassStudent[],
  sheetStudents: readonly SheetStudent[],
  semester: Pick<SemesterResult, "session" | "semester" | "level">,
): ComparedResults {
  const byRegNumber = new Map(classList.map((student) => [student.regNumber, student]));
  const added: ComparedResults["added"][number][] = [];
  const changed: ComparedResults["changed"][number][] = [];
  const notOnClassList: SheetStudent[] = [];
  const namesDiffer: ComparedResults["namesDiffer"][number][] = [];
  let unchanged = 0;
  const onSheet = new Set<string>();

  for (const sheet of sheetStudents) {
    const student = byRegNumber.get(sheet.regNumber);
    if (!student) {
      notOnClassList.push(sheet);
      continue;
    }
    onSheet.add(student.studentId);
    if (sheet.name !== "" && !sameName(sheet.name, student.name)) {
      namesDiffer.push({ sheet, listedName: student.name });
    }
    const result: SemesterResult = {
      ...semester,
      previousGpa: sheet.previousGpa,
      gpa: sheet.gpa,
      cgpa: sheet.cgpa,
      courses: sheet.courses,
    };
    if (!student.saved) {
      added.push({ student, sheet, result });
      continue;
    }
    const differences = differencesBetween(student.saved.result, result);
    if (differences.length === 0) {
      unchanged += 1;
    } else {
      changed.push({ student, saved: student.saved, result, differences });
    }
  }

  const notInFile = classList.filter((student) => student.saved && !onSheet.has(student.studentId)).length;
  return { added, changed, unchanged, notOnClassList, namesDiffer, notInFile };
}
