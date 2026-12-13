// the grades a result sheet can show for a course
export const grades = ["A", "B", "C", "D", "E", "F"] as const;
export type Grade = (typeof grades)[number];

// reads a grade from a cell. " b " becomes "B". anything that isn't a single
// grade letter returns null, and the import flags it instead of guessing.
export function readGrade(text: string): Grade | null {
  const cleaned = text.trim().toUpperCase();
  return (grades as readonly string[]).includes(cleaned) ? (cleaned as Grade) : null;
}
