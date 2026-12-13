import type { Result, SheetColumnGuess } from "@sentportal/shared";

// asks an ai which column of a result sheet holds what, from its title rows
export type LayoutFinder = (titleRows: string) => Promise<Result<SheetColumnGuess[], "ai-not-set-up" | "ai-unavailable">>;
