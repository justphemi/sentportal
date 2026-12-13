import { semesterLabels } from "@sentportal/shared";
import type { FilteredStudent } from "./filter-students";

// the filtered students as a table for excel: one row per student per
// semester that matched, a column per course, grades and gpa values exactly
// as saved. a student with no results gets one row with their details.
export function exportRows(filtered: readonly FilteredStudent[]): { headings: string[]; rows: string[][] } {
  const codes: string[] = [];
  for (const { semesters } of filtered) {
    for (const semester of semesters) {
      for (const course of semester.courses) {
        if (!codes.includes(course.code)) codes.push(course.code);
      }
    }
  }
  const headings = ["Reg number", "Name", "Email", "Class", "Standing", "Session", "Semester", "Level", ...codes, "Previous GPA", "GPA", "CGPA"];
  const rows = filtered.flatMap(({ student, semesters }) => {
    const details = [student.regNumber, student.name, student.email ?? "", student.entrySession, student.standing];
    if (semesters.length === 0) return [[...details, ...headings.slice(details.length).map(() => "")]];
    return semesters.map((semester) => {
      const grades = new Map(semester.courses.map((course) => [course.code, course.grade]));
      return [
        ...details,
        semester.session,
        semesterLabels[semester.semester],
        String(semester.level),
        ...codes.map((code) => grades.get(code) ?? ""),
        semester.previousGpa ?? "",
        semester.gpa ?? "",
        semester.cgpa ?? "",
      ];
    });
  });
  return { headings, rows };
}
