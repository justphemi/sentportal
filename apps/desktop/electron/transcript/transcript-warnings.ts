import { semesterLabels, type Semester, type TranscriptSnapshot } from "@sentportal/shared";

const semesterName = (each: { session: string; semester: Semester }) => `${each.session} ${semesterLabels[each.semester].toLowerCase()}`;

// what someone should know before making a transcript. none of these stop
// it being made.
export function transcriptWarnings(
  snapshot: TranscriptSnapshot,
  semestersWithout: readonly { session: string; semester: Semester; level: number }[],
): string[] {
  const warnings: string[] = [];
  // oldest first, like the transcript
  for (const missing of [...semestersWithout].reverse()) {
    warnings.push(`No results saved for ${semesterName(missing)}, ${missing.level} level.`);
  }
  const untitled = [
    ...new Set(snapshot.semesters.flatMap((semester) => semester.courses.filter((course) => course.title === null).map((course) => course.code))),
  ];
  if (untitled.length > 0) {
    const one = untitled.length === 1;
    warnings.push(`${untitled.join(", ")} ${one ? "has" : "have"} no title for the session ${one ? "it was" : "they were"} taken in. Add titles on the Courses page.`);
  }
  for (const semester of snapshot.semesters) {
    const missing = [
      semester.gpa === null ? "GPA" : null,
      semester.cgpa === null ? "CGPA" : null,
    ].filter((name) => name !== null);
    if (missing.length > 0) warnings.push(`${semesterName(semester)} has no ${missing.join(" or ")}.`);
  }
  return warnings;
}
