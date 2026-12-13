// the instructions for the ai. it only ever sees a sheet's title rows.
export const layoutPrompt = `You read the column titles of a university result sheet and say what each column holds.

The sheet has one row per student. Columns usually include a serial number, the student's name, the registration number (reg no, matric no), one column per course (titled with a course code such as "SEN 301", "GST111" or "MTH 201 (3)"), the previous GPA or previous CGPA, the GPA for this semester, the CGPA, and remarks.

You are given the title rows, one per line, as "Row N: A=title | B=title | ...". Titles split over two rows (a merged cell above smaller ones) belong together.

Answer with JSON only, in this shape:
{"columns":[{"column":"A","role":"other","courseCode":null}]}

List every column that has a title. role is one of:
- "reg-number": the registration or matric number
- "name": the student's name (if the name is split over several columns, use the surname column)
- "previous-gpa": the previous GPA or CGPA carried in from earlier semesters
- "gpa": this semester's GPA
- "cgpa": the cumulative GPA after this semester
- "course": a course; set courseCode to the code written as letters, a space and digits, e.g. "SEN 301"
- "other": anything else (serial number, units, remarks, totals)
courseCode is null for every role except "course". Use each of reg-number, name, previous-gpa, gpa and cgpa at most once.`;
