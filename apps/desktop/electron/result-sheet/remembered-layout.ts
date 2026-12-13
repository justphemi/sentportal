import { z } from "zod";
import type { SheetRows } from "../spreadsheet/sheet-rows";
import type { NamedRole, RememberedLayout, ResultSheetLayout } from "./result-sheet-layout";
import { readCourseCode } from "@sentportal/shared";
import { columnTitles, simplifyTitle } from "./sheet-titles";

// the shape a remembered layout is checked against after decrypting
export const rememberedLayoutSchema = z.object({
  titles: z.partialRecord(z.enum(["regNumber", "name", "previousGpa", "gpa", "cgpa"]), z.string().max(300)),
  courseCodes: z.record(z.string().max(300), z.string().max(20)).default({}),
  decimalPlaces: z.number().int().min(0).max(6),
});

// what to remember of a confirmed layout: the title of each role's column
export function rememberLayout(rows: SheetRows, layout: ResultSheetLayout): RememberedLayout {
  const titles = columnTitles(rows, layout.firstDataRow);
  const remembered: Partial<Record<NamedRole, string>> = {};
  const roles: readonly [NamedRole, number | null][] = [
    ["regNumber", layout.regNumber],
    ["name", layout.name],
    ["previousGpa", layout.previousGpa],
    ["gpa", layout.gpa],
    ["cgpa", layout.cgpa],
  ];
  for (const [role, column] of roles) {
    const title = column === null ? "" : (titles[column] ?? "");
    if (title !== "") remembered[role] = title;
  }
  // a title that is already a code needs no remembering
  const courseCodes: Record<string, string> = {};
  for (const course of layout.courses) {
    const title = titles[course.column] ?? "";
    if (title !== "" && readCourseCode(title) !== course.code) courseCodes[simplifyTitle(title)] = course.code;
  }
  return { titles: remembered, courseCodes, decimalPlaces: layout.decimalPlaces };
}
