import { join } from "node:path";
import type { CourseCode, RegNumber, SemesterResult } from "@sentportal/shared";
import { describe, expect, it } from "vitest";
import { readSpreadsheetFile } from "../spreadsheet/read-spreadsheet-file";
import type { SheetRows } from "../spreadsheet/sheet-rows";
import { compareResults, type ClassStudent } from "../result-sheet/compare-results";
import { detectResultSheetLayout, rowsSafeForAi } from "../result-sheet/detect-result-sheet-layout";
import { layoutFromAi } from "../result-sheet/layout-from-ai";
import { readResultSheet } from "../result-sheet/read-result-sheet";
import { rememberLayout } from "../result-sheet/remembered-layout";
import { titleRowsText } from "../result-sheet/title-rows-text";

// the fixture is a hand made .xlsx with fake students: two title lines, a
// blank line, column titles, then students with grades and gpa values as
// excel stores them (3.6666666666666665), a lowercase grade, a bad grade,
// "N/A" for a gpa, a repeated reg number, a row with no reg number, and two
// footer lines
const fixture = join(__dirname, "fixtures", "result-sheet.xlsx");

async function fixtureRows(): Promise<SheetRows> {
  const read = await readSpreadsheetFile(fixture);
  if (!read.ok) throw new Error(read.reason);
  return read.value.rows;
}

const semester = { session: "2024/2025", semester: "first", level: 300 } as const;

function student(regNumber: string, name: string, saved: SemesterResult | null = null): ClassStudent {
  return {
    studentId: `id-${regNumber}`,
    regNumber: regNumber as RegNumber,
    name,
    saved: saved ? { recordId: `record-${regNumber}`, result: saved, updatedAt: "2026-01-01T00:00:00.000Z" } : null,
  };
}

describe("finding a result sheet's layout", () => {
  it("finds the reg numbers, courses and gpa columns from the titles", async () => {
    const detected = detectResultSheetLayout(await fixtureRows(), null);
    expect(detected?.isConfident).toBe(true);
    expect(detected?.layout).toEqual({
      firstDataRow: 4,
      regNumber: 2,
      name: 1,
      previousGpa: 7,
      gpa: 8,
      cgpa: 9,
      courses: [
        { column: 3, code: "SEN 301" },
        { column: 4, code: "SEN 303" },
        { column: 5, code: "SEN 305" },
        { column: 6, code: "GST 311" },
      ],
      decimalPlaces: 2,
    });
  });

  it("joins titles split over two rows, and uses the titles confirmed last time", () => {
    const rows: SheetRows = [
      ["", "", "", "GPA", "", ""],
      ["MATRIC", "SEN 401", "SEN 403", "LAST", "THIS", "OVERALL"],
      ["20211000001", "A", "B", "3.5", "4", "3.75"],
    ];
    const first = detectResultSheetLayout(rows, null);
    // "GPA LAST" and "THIS" aren't known titles, so the advisor is asked
    expect(first?.isConfident).toBe(false);
    expect(first?.layout.regNumber).toBe(0);

    const remembered = { titles: { previousGpa: "GPA LAST", gpa: "THIS", cgpa: "OVERALL" }, courseCodes: {}, decimalPlaces: 1 };
    const second = detectResultSheetLayout(rows, remembered);
    expect(second?.isConfident).toBe(true);
    expect(second?.layout).toMatchObject({ previousGpa: 3, gpa: 4, cgpa: 5, decimalPlaces: 1 });
  });

  it("remembers the codes the advisor gave course columns titled with course names", () => {
    const rows: SheetRows = [
      ["MATRIC", "Software Testing", "Data Mining", "GPA", "CGPA"],
      ["20211000001", "A", "B", "4", "3.75"],
    ];
    const first = detectResultSheetLayout(rows, null);
    expect(first?.layout.courses).toEqual([]);
    if (!first) throw new Error("no layout");

    const confirmed = { ...first.layout, courses: [{ column: 1, code: "SEN 402" as CourseCode }, { column: 2, code: "SEN 404" as CourseCode }] };
    const remembered = rememberLayout(rows, confirmed);
    expect(remembered).toEqual({
      titles: { regNumber: "MATRIC", gpa: "GPA", cgpa: "CGPA" },
      courseCodes: { softwaretesting: "SEN 402", datamining: "SEN 404" },
      decimalPlaces: 2,
    });
    const next = detectResultSheetLayout(rows, remembered);
    expect(next?.isConfident).toBe(true);
    expect(next?.layout.courses).toEqual(confirmed.courses);
  });

  it("gives up when there are no reg numbers at all", () => {
    expect(detectResultSheetLayout([["NAME", "SEN 301"], ["OKAFOR", "A"]], null)).toBeNull();
  });

  it("only offers the ai the rows above the students", async () => {
    const safe = rowsSafeForAi(await fixtureRows());
    expect(safe.map((row) => [row.rowNumber, row.cells[0]])).toEqual([
      [1, "FEDERAL UNIVERSITY OF TECHNOLOGY, OWERRI"],
      [2, expect.stringContaining("2024/2025")],
      [4, "S/N"],
    ]);
    expect(titleRowsText(safe).split("\n")[2]).toBe(
      "Row 4: A=S/N | B=NAME | C=REG NO | D=SEN 301 | E=SEN 303 | F=SEN305 (3) | G=GST 311 | H=PREV. GPA | I=GPA | J=CGPA | K=REMARK",
    );
    // a sheet whose first student has no reg number still stops at the grades
    const noRegNumber = rowsSafeForAi([["NAME", "SEN 301"], ["OKAFOR", "A"], ["BELLO", "B"]]);
    expect(noRegNumber).toEqual([{ rowNumber: 1, cells: ["NAME", "SEN 301"] }]);
  });
});

describe("using the ai's answer", () => {
  it("keeps the reg numbers and first row found from the sheet, and drops guesses that can't be right", () => {
    const layout = layoutFromAi(
      [
        { column: "A", role: "reg-number", courseCode: null },
        { column: "B", role: "name", courseCode: null },
        { column: "C", role: "course", courseCode: "sen401" },
        { column: "D", role: "course", courseCode: "not a code" },
        { column: "E", role: "gpa", courseCode: null },
        { column: "F", role: "cgpa", courseCode: null },
        { column: "Z", role: "previous-gpa", courseCode: null },
      ],
      { firstDataRow: 3, regNumber: 2, decimalPlaces: 2 },
      6,
    );
    expect(layout).toEqual({
      firstDataRow: 3,
      regNumber: 2,
      name: 1,
      previousGpa: null,
      gpa: 4,
      cgpa: 5,
      courses: [{ column: 2, code: "SEN 401" }],
      decimalPlaces: 2,
    });
  });
});

describe("reading a result sheet", () => {
  it("reads each student's grades and gpa values exactly as the sheet shows them", async () => {
    const rows = await fixtureRows();
    const detected = detectResultSheetLayout(rows, null);
    if (!detected) throw new Error("no layout");
    const read = readResultSheet(rows, detected.layout);

    expect(read.students.map((each) => each.regNumber)).toEqual(["20221000001", "20221000002", "20221000003", "20221000008", "20229999999"]);
    expect(read.students[0]).toEqual({
      row: 5,
      regNumber: "20221000001",
      name: "OKAFOR CHINEDU JOHN",
      previousGpa: "3.67",
      gpa: "4.25",
      cgpa: "3.88",
      courses: [
        { code: "SEN 301", grade: "A" },
        { code: "SEN 303", grade: "B" },
        { code: "SEN 305", grade: "A" },
        { code: "GST 311", grade: "C" },
      ],
    });
    // a lowercase grade is read; a course with no grade is left out
    expect(read.students[1]?.courses[1]).toEqual({ code: "SEN 303", grade: "B" });
    expect(read.students[2]?.courses.map((course) => course.code)).toEqual(["SEN 301", "SEN 303", "SEN 305"]);
    expect(read.students[2]?.cgpa).toBe("2.83");

    expect(read.problems).toEqual([
      { row: 8, kind: "bad-grade", text: "20221000004", course: "SEN 305", value: "AB" },
      { row: 11, kind: "bad-gpa", text: "20221000009", field: "previous GPA", value: "N/A" },
      { row: 12, kind: "repeated-reg-number", text: "20221000001", firstRow: 5 },
      { row: 13, kind: "no-reg-number", text: "NO NUMBER" },
    ]);
  });
});

describe("comparing a result sheet with what is saved", () => {
  it("sorts the sheet's students into new, changed, unchanged and not on the class list", async () => {
    const rows = await fixtureRows();
    const detected = detectResultSheetLayout(rows, null);
    if (!detected) throw new Error("no layout");
    const read = readResultSheet(rows, detected.layout);

    const savedFirst = (sheetIndex: number): SemesterResult => {
      const sheet = read.students[sheetIndex];
      if (!sheet) throw new Error("missing");
      return { ...semester, previousGpa: sheet.previousGpa, gpa: sheet.gpa, cgpa: sheet.cgpa, courses: sheet.courses };
    };
    const changedBefore: SemesterResult = { ...savedFirst(1), gpa: "3.40", courses: [{ code: "SEN 301", grade: "C" }, ...savedFirst(1).courses.slice(1)] };
    const classList = [
      student("20221000001", "Okafor Chinedu John", savedFirst(0)),
      student("20221000002", "ADEYEMI TOLULOPE", changedBefore),
      student("20221000003", "BELLO AMINA GRACE"),
      student("20221000004", "EZE IFEOMA", savedFirst(0)),
      student("20221000008", "IBRAHIM MUSA"),
    ];
    const compared = compareResults(classList, read.students, semester);

    expect(compared.unchanged).toBe(1);
    expect(compared.added.map((each) => each.student.regNumber)).toEqual(["20221000003", "20221000008"]);
    expect(compared.added[0]?.result).toMatchObject({ session: "2024/2025", semester: "first", level: 300, cgpa: "2.83" });
    expect(compared.changed).toHaveLength(1);
    expect(compared.changed[0]?.differences).toEqual([
      { what: "SEN 301", from: "C", to: "B" },
      { what: "GPA", from: "3.40", to: "3.50" },
    ]);
    expect(compared.notOnClassList.map((each) => each.regNumber)).toEqual(["20229999999"]);
    // "BELLO AMINA" on the sheet, "BELLO AMINA GRACE" on the class list
    expect(compared.namesDiffer.map((each) => each.sheet.regNumber)).toEqual(["20221000003"]);
    // eze has saved results but a bad grade on this sheet, so they're left alone
    expect(compared.notInFile).toBe(1);
  });
});
