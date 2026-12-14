import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RegNumber } from "@sentportal/shared";
import { describe, expect, it } from "vitest";
import { detectClassListColumns } from "../class-list/class-list-columns";
import { compareClassLists, type SavedStudent } from "../class-list/compare-class-lists";
import { readClassList, type ListedStudent } from "../class-list/read-class-list";
import { readCsv } from "../spreadsheet/read-csv";
import { readSpreadsheetFile } from "../spreadsheet/read-spreadsheet-file";
import { columnLetter } from "../spreadsheet/sheet-rows";

// the fixture is a hand made .xlsx with fake students: two title lines,
// then column titles, long numeric reg numbers, a name split over three
// columns, a blank row, a bad email, a repeated reg number, a row with no
// reg number and a row with no name
const fixture = join(__dirname, "fixtures", "class-list.xlsx");

// writes a file into a fresh temporary folder and returns its path
async function temporaryFile(name: string, contents: string): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "sentportal-test-"));
  const path = join(folder, name);
  await writeFile(path, contents);
  return path;
}

describe("reading a spreadsheet file", () => {
  it("reads an xlsx file, keeping long numbers exactly", async () => {
    const read = await readSpreadsheetFile(fixture);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.sheetName).toBe("Class list");
    expect(read.value.rows[4]?.[1]).toBe("20221000001");
  });

  it("refuses old .xls files, other files, empty files and broken files", async () => {
    expect(await readSpreadsheetFile(await temporaryFile("list.xls", "x"))).toEqual({ ok: false, reason: "old-excel-file" });
    expect(await readSpreadsheetFile(await temporaryFile("list.pdf", "x"))).toEqual({ ok: false, reason: "not-a-spreadsheet" });
    expect(await readSpreadsheetFile(await temporaryFile("list.csv", "\n , \n"))).toEqual({ ok: false, reason: "empty-file" });
    expect(await readSpreadsheetFile(await temporaryFile("list.xlsx", "not a zip"))).toEqual({ ok: false, reason: "unreadable-file" });
  });

  it("reads csv the way excel writes it", () => {
    expect(readCsv('﻿Reg No,Name\r\n"SEN/1234","Okafor, Chinedu ""CJ"""\r\n2022999,"Two\nlines"')).toEqual([
      ["Reg No", "Name"],
      ["SEN/1234", 'Okafor, Chinedu "CJ"'],
      ["2022999", "Two\nlines"],
    ]);
  });

  it("names columns like excel does", () => {
    expect([0, 25, 26, 27, 701, 702].map(columnLetter)).toEqual(["A", "Z", "AA", "AB", "ZZ", "AAA"]);
  });
});

describe("finding the columns", () => {
  it("finds titles below a few lines of heading, with the name split in three", async () => {
    const read = await readSpreadsheetFile(fixture);
    if (!read.ok) throw new Error(read.reason);
    expect(detectClassListColumns(read.value.rows)).toEqual({ headerRow: 3, regNumber: 1, nameParts: [2, 3, 4], email: 5 });
  });

  it("prefers a full name column when there is one", () => {
    const rows = [["Matric No", "Student Name", "Surname"], ["SEN/2022/0001", "Ada Obi", "Obi"]];
    expect(detectClassListColumns(rows)).toEqual({ headerRow: 0, regNumber: 0, nameParts: [1], email: null });
  });

  it("guesses from the values when there are no titles", () => {
    const rows = [
      ["1", "Okafor Chinedu", "20221000001"],
      ["2", "Adeyemi Tolu", "20221000002"],
      ["3", "Bello Amina", "20221000003"],
    ];
    expect(detectClassListColumns(rows)).toEqual({ headerRow: null, regNumber: 2, nameParts: [1], email: null });
  });

  it("gives up rather than guess wrongly", () => {
    expect(detectClassListColumns([["a", "b"], ["c", "d"]])).toBeNull();
  });
});

describe("reading the students", () => {
  it("reads each student and says exactly what is wrong with each skipped row", async () => {
    const read = await readSpreadsheetFile(fixture);
    if (!read.ok) throw new Error(read.reason);
    const columns = detectClassListColumns(read.value.rows);
    if (!columns) throw new Error("no columns");
    const list = readClassList(read.value.rows, columns);

    expect(list.students.map((student) => [student.row, student.regNumber, student.name, student.email])).toEqual([
      [5, "20221000001", "OKAFOR CHINEDU JOHN", "chinedu.okafor@example.com"],
      [6, "20221000002", "ADEYEMI TOLU", "tolu.adeyemi@example.com"],
      [7, "20221000003", "BELLO AMINA GRACE", null],
      [9, "20221000004", "EZE IFEOMA", null],
    ]);
    expect(list.problems).toEqual([
      { row: 7, kind: "bad-email", text: "not an email" },
      { row: 10, kind: "repeated-reg-number", text: "20221000002", firstRow: 6 },
      { row: 11, kind: "no-reg-number", text: "NWOSU EMEKA" },
      { row: 12, kind: "no-name", text: "20221000007" },
    ]);
    expect(list.blankRows).toBe(1);
  });

  it("flags reg numbers excel has rounded", () => {
    const list = readClassList([["Reg No", "Name"], ["2.0221E+10", "Ada Obi"]], {
      headerRow: 0,
      regNumber: 0,
      nameParts: [1],
      email: null,
    });
    expect(list.problems).toEqual([{ row: 2, kind: "excel-rounded-reg-number", text: "2.0221E+10" }]);
  });
});

describe("comparing with what is saved", () => {
  const saved = (regNumber: string, name: string, email: string | null): SavedStudent => ({
    id: `id-${regNumber}`,
    regNumber: regNumber as RegNumber,
    name,
    email,
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
  const listed = (regNumber: string, name: string, email: string | null, emailWasUnreadable = false): ListedStudent => ({
    row: 2,
    regNumber: regNumber as RegNumber,
    name,
    email,
    emailWasUnreadable,
  });

  it("sorts students into added, changed, missing and unchanged", () => {
    const comparison = compareClassLists(
      [saved("1001", "Ada Obi", "ada@example.com"), saved("1002", "Ben Eze", null), saved("1003", "Chi Uba", null)],
      [listed("1001", "Ada Obi", "ada@example.com"), listed("1002", "Benjamin Eze", "ben@example.com"), listed("1004", "Dayo Ade", null)],
      true,
    );
    expect(comparison.added.map((student) => student.regNumber)).toEqual(["1004"]);
    expect(comparison.changed).toEqual([
      expect.objectContaining({
        name: { from: "Ben Eze", to: "Benjamin Eze" },
        email: { from: null, to: "ben@example.com" },
      }),
    ]);
    expect(comparison.missing.map((student) => student.regNumber)).toEqual(["1003"]);
    expect(comparison.unchanged).toBe(1);
  });

  it("leaves saved emails alone when the file has no emails or an unreadable one", () => {
    const savedList = [saved("1001", "Ada Obi", "ada@example.com")];
    expect(compareClassLists(savedList, [listed("1001", "Ada Obi", null)], false).unchanged).toBe(1);
    expect(compareClassLists(savedList, [listed("1001", "Ada Obi", null, true)], true).unchanged).toBe(1);
    // but a file with emails that simply has none for this student does clear it
    expect(compareClassLists(savedList, [listed("1001", "Ada Obi", null)], true).changed).toHaveLength(1);
  });
});

describe("futo's official class list", () => {
  // the shape of the real list: the portal's short student id sits before
  // the matric number, and some students share a student id
  const rows = readCsv(
    [
      "S/N,StudentId,FULL NAME,MATRIC NO.",
      "1,69599,ABIBO  MELVIN,20231376642",
      "2,64534,ABONYI KENECHUKWU,20231368312",
      "3,69599,ADA OBI,20231398092",
      "4,,MONYE SAMUEL,20221309702",
    ].join("\n"),
  );

  it("takes the matric number, not the student id", () => {
    const columns = detectClassListColumns(rows);
    expect(columns).toMatchObject({ headerRow: 0, regNumber: 3, nameParts: [2] });
    const read = readClassList(rows, columns!);
    expect(read.problems).toEqual([]);
    expect(read.students.map((student) => student.regNumber)).toEqual(["20231376642", "20231368312", "20231398092", "20221309702"]);
    expect(read.students[0]?.name).toBe("ABIBO MELVIN");
  });
});
