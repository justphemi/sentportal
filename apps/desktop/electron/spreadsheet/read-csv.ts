import type { SheetRows } from "./sheet-rows";

// reads csv text the way excel writes it: commas between cells, double
// quotes around cells that contain commas, quotes or line breaks, and ""
// for a quote inside a quoted cell. a byte order mark at the start is ignored.
export function readCsv(text: string): SheetRows {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let isQuoted = false;
  const input = text.startsWith("﻿") ? text.slice(1) : text;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (isQuoted) {
      if (character === '"' && input[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        isQuoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell === "") {
      isQuoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      // a windows line ending is "\r\n": treat it as one break
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  // the last line may not end with a line break
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
