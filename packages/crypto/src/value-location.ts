import { stringToBytes } from "./text-encoding";

// where a value lives: which table, which row, which field.
// this is bound into the encryption, so a value only decrypts in the exact
// place it was saved. if someone copied one student's encrypted grade onto
// another student's row, it would fail to decrypt instead of quietly
// showing the wrong grade.
export type ValueLocation = {
  readonly table: string;
  readonly rowId: string;
  readonly field: string;
};

// turns a location into the bytes fed into the encryption
export function locationToBytes(location: ValueLocation): Uint8Array {
  // the separator can't appear in our table, id or field names,
  // so two different locations can never produce the same text
  return stringToBytes(`sentportal|${location.table}|${location.rowId}|${location.field}`);
}
