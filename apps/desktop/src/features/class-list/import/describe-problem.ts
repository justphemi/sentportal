import type { ClassListProblem } from "../../../../electron/bridge/bridge-types";

// one line about a row that won't be saved as it is, naming the row as
// excel numbers it so the advisor can find and fix it
export function describeProblem(problem: ClassListProblem): string {
  const row = `Row ${problem.row}`;
  switch (problem.kind) {
    case "no-reg-number":
      return `${row}: ${problem.text} has no reg number. Skipped.`;
    case "bad-reg-number":
      return `${row}: "${problem.text}" isn't a reg number. Skipped.`;
    case "excel-rounded-reg-number":
      return `${row}: Excel shows the reg number as ${problem.text}, which has lost digits. Format the column as text in Excel and upload again. Skipped.`;
    case "no-name":
      return `${row}: ${problem.text} has no name. Skipped.`;
    case "bad-email":
      return `${row}: "${problem.text}" isn't an email. The student is kept without it.`;
    case "repeated-reg-number":
      return `${row}: ${problem.text} is already on row ${problem.firstRow ?? "above"}. Skipped.`;
    case "in-another-class":
      return `${row}: ${problem.text} already belongs to a student in another class. Skipped.`;
  }
}
