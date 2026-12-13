import { randomUUID } from "node:crypto";
import type { StudentDetails } from "@sentportal/shared";
import type { ClassListColumns } from "./class-list-columns";
import type { ChangedStudent, SavedStudent } from "./compare-class-lists";
import type { ListedStudent } from "./read-class-list";
import type { SheetRows } from "../spreadsheet/sheet-rows";

// the class list being imported, kept in the main process's memory only.
// the file's rows never go to the screens or the server; the screens get a
// summary, and the server gets only the encrypted changes the advisor ticks.
// there is one import at a time; choosing a new file replaces it, and
// saving or logging out forgets it.

export type OpenedFile = {
  readonly fileId: string;
  readonly fileName: string;
  readonly sheetName: string;
  readonly rows: SheetRows;
};

// one change the advisor can tick, by the key the screens use for it
export type PendingChange =
  | { readonly kind: "add"; readonly student: ListedStudent }
  | { readonly kind: "change"; readonly change: ChangedStudent }
  | { readonly kind: "remove"; readonly student: SavedStudent };

export type PreparedPreview = {
  readonly previewId: string;
  readonly cohortId: string;
  readonly columns: ClassListColumns;
  readonly changes: ReadonlyMap<string, PendingChange>;
};

let openedFile: OpenedFile | null = null;
let preparedPreview: PreparedPreview | null = null;

export function rememberOpenedFile(file: Omit<OpenedFile, "fileId">): OpenedFile {
  openedFile = { ...file, fileId: randomUUID() };
  preparedPreview = null;
  return openedFile;
}

export function currentOpenedFile(): OpenedFile | null {
  return openedFile;
}

export function rememberPreview(preview: Omit<PreparedPreview, "previewId">): PreparedPreview {
  preparedPreview = { ...preview, previewId: randomUUID() };
  return preparedPreview;
}

export function currentPreview(): PreparedPreview | null {
  return preparedPreview;
}

// forgets the file and its preview
export function forgetImport(): void {
  openedFile = null;
  preparedPreview = null;
}

// the details a change would save
export function detailsAfter(change: PendingChange): StudentDetails | null {
  switch (change.kind) {
    case "add":
      return { regNumber: change.student.regNumber, name: change.student.name, email: change.student.email };
    case "change": {
      const { saved, name, email } = change.change;
      return { regNumber: saved.regNumber, name: name ? name.to : saved.name, email: email ? email.to : saved.email };
    }
    case "remove":
      return null;
  }
}

// the details as they were before a change
export function detailsBefore(change: PendingChange): StudentDetails | null {
  switch (change.kind) {
    case "add":
      return null;
    case "change":
      return { regNumber: change.change.saved.regNumber, name: change.change.saved.name, email: change.change.saved.email };
    case "remove":
      return { regNumber: change.student.regNumber, name: change.student.name, email: change.student.email };
  }
}
