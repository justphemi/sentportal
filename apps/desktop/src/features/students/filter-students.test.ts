import { describe, expect, it } from "vitest";
import type { SemesterView, StudentRecord } from "../../../electron/bridge/bridge-types";
import { filterStudents, noFilter } from "./filter-students";

const semester = (session: string, which: "first" | "second", cgpa: string | null, courses: [string, string][]): SemesterView => ({
  recordId: `${session}-${which}`,
  session,
  semester: which,
  level: 300,
  previousGpa: null,
  gpa: cgpa,
  cgpa,
  courses: courses.map(([code, grade]) => ({ code, grade, title: null })),
});

const student = (regNumber: string, name: string, cohortId: string, standing: string, semesters: SemesterView[]): StudentRecord => ({
  studentId: regNumber,
  cohortId,
  entrySession: "2022/2023",
  standing,
  regNumber,
  name,
  email: null,
  semesters,
});

const students = [
  student("20221000001", "OKAFOR CHINEDU", "a", "400 level", [
    semester("2024/2025", "first", "3.88", [["SEN 301", "A"], ["SEN 303", "B"]]),
    semester("2024/2025", "second", "4.00", [["SEN 302", "A"]]),
  ]),
  student("20221000002", "ADEYEMI TOLU", "a", "400 level", [semester("2024/2025", "first", "2.40", [["SEN 301", "F"]])]),
  student("20181000009", "BELLO AMINA", "b", "Graduated", []),
];
const regNumbers = (filtered: ReturnType<typeof filterStudents>) => filtered.map((each) => each.student.regNumber);

describe("filtering students", () => {
  it("shows everyone with no filter", () => {
    expect(regNumbers(filterStudents(students, noFilter))).toEqual(["20221000001", "20221000002", "20181000009"]);
  });

  it("filters by class, standing and a search on name or reg number", () => {
    expect(regNumbers(filterStudents(students, { ...noFilter, cohortId: "b" }))).toEqual(["20181000009"]);
    expect(regNumbers(filterStudents(students, { ...noFilter, standing: "Graduated" }))).toEqual(["20181000009"]);
    expect(regNumbers(filterStudents(students, { ...noFilter, search: "  tolu " }))).toEqual(["20221000002"]);
    expect(regNumbers(filterStudents(students, { ...noFilter, search: "2018" }))).toEqual(["20181000009"]);
  });

  it("filters by a course and grade, keeping the semesters that matched", () => {
    const failed = filterStudents(students, { ...noFilter, courseCode: "sen301", grade: "F" });
    expect(regNumbers(failed)).toEqual(["20221000002"]);
    const second = filterStudents(students, { ...noFilter, semester: "second" });
    expect(second.map((each) => [each.student.regNumber, each.semesters.length])).toEqual([["20221000001", 1]]);
  });

  it("checks the cgpa range on the latest semester that counts", () => {
    expect(regNumbers(filterStudents(students, { ...noFilter, lowestCgpa: "3.9" }))).toEqual(["20221000001"]);
    expect(regNumbers(filterStudents(students, { ...noFilter, lowestCgpa: "3.9", semester: "first" }))).toEqual([]);
    expect(regNumbers(filterStudents(students, { ...noFilter, highestCgpa: "2.5" }))).toEqual(["20221000002"]);
  });
});
