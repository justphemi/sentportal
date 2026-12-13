import type { ResultProblem } from "../../../../electron/bridge/bridge-types";

// one line about a row of the sheet that won't be saved, naming the row as
// excel numbers it so the advisor can find and fix it
export function describeResultProblem(problem: ResultProblem): string {
  const row = `Row ${problem.row}`;
  switch (problem.kind) {
    case "no-reg-number":
      return `${row}: ${problem.text} has grades but no reg number. Skipped.`;
    case "bad-reg-number":
      return `${row}: "${problem.text}" isn't a reg number. Skipped.`;
    case "excel-rounded-reg-number":
      return `${row}: Excel shows the reg number as ${problem.text}, which has lost digits. Format the column as text in Excel and upload again. Skipped.`;
    case "repeated-reg-number":
      return `${row}: ${problem.text} is already on row ${problem.firstRow}. Skipped.`;
    case "bad-grade":
      return `${row}: ${problem.text} has "${problem.value}" for ${problem.course}, which isn't a grade from A to F. Skipped.`;
    case "bad-gpa":
      return `${row}: ${problem.text} has "${problem.value}" for the ${problem.field}, which isn't a GPA. Skipped.`;
    case "no-results":
      return `${row}: ${problem.text} has no grades. Skipped.`;
    case "not-on-class-list":
      return `${row}: ${problem.text} isn't on this class's class list. Skipped.`;
  }
}
