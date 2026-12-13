import type { SemesterView, StudentRecord } from "../../../electron/bridge/bridge-types";

// what the students page is filtered by. an empty value means "any".
export type StudentFilter = {
  readonly cohortId: string;
  // "100 level" to "500 level", or "Graduated"
  readonly standing: string;
  readonly session: string;
  readonly semester: string;
  readonly courseCode: string;
  readonly grade: string;
  readonly lowestCgpa: string;
  readonly highestCgpa: string;
  // part of a name or reg number
  readonly search: string;
};

export const noFilter: StudentFilter = {
  cohortId: "",
  standing: "",
  session: "",
  semester: "",
  courseCode: "",
  grade: "",
  lowestCgpa: "",
  highestCgpa: "",
  search: "",
};

// a student who passes the filter, with the semesters that matched it
export type FilteredStudent = { readonly student: StudentRecord; readonly semesters: readonly SemesterView[] };

// filters students in the app, where their details are readable.
// the session, semester, course and grade pick which of a student's
// semesters count; a student needs at least one when any of those is set.
// the cgpa range is checked on the latest semester that counts.
export function filterStudents(students: readonly StudentRecord[], filter: StudentFilter): FilteredStudent[] {
  const search = filter.search.trim().toUpperCase().replace(/\s+/g, " ");
  const lowest = filter.lowestCgpa.trim() === "" ? null : Number(filter.lowestCgpa);
  const highest = filter.highestCgpa.trim() === "" ? null : Number(filter.highestCgpa);
  const code = filter.courseCode.trim().toUpperCase().replace(/\s+/g, "");
  const picksSemesters = filter.session !== "" || filter.semester !== "" || code !== "" || filter.grade !== "";

  return students.flatMap((student): FilteredStudent[] => {
    if (filter.cohortId !== "" && student.cohortId !== filter.cohortId) return [];
    if (filter.standing !== "" && student.standing !== filter.standing) return [];
    if (search !== "" && !student.name.toUpperCase().includes(search) && !student.regNumber.includes(search)) return [];

    const semesters = student.semesters.filter(
      (semester) =>
        (filter.session === "" || semester.session === filter.session) &&
        (filter.semester === "" || semester.semester === filter.semester) &&
        (code === "" && filter.grade === ""
          ? true
          : semester.courses.some(
              (course) => (code === "" || course.code.replace(/\s+/g, "") === code) && (filter.grade === "" || course.grade === filter.grade),
            )),
    );
    if (picksSemesters && semesters.length === 0) return [];

    if (lowest !== null || highest !== null) {
      const cgpa = [...semesters].reverse().find((semester) => semester.cgpa !== null)?.cgpa;
      if (cgpa === undefined || cgpa === null) return [];
      const value = Number(cgpa);
      if ((lowest !== null && !(value >= lowest)) || (highest !== null && !(value <= highest))) return [];
    }
    return [{ student, semesters }];
  });
}
