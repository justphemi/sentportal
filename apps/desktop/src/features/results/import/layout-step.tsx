"use client";

import { useState } from "react";
import type { LayoutChoice, OpenedResultSheet } from "../../../../electron/bridge/bridge-types";
import { Button } from "../../../components/button";
import tableStyles from "../../../components/data-table.module.css";
import rowStyles from "../../../components/form-row.module.css";
import styles from "../../../components/import-steps.module.css";
import { SelectField, type SelectOption } from "../../../components/select-field";
import { TextField } from "../../../components/text-field";
import type { ResultImport } from "./use-result-import";

// "none" in a drop down that may be left empty
const none = "";
// how many rows from the top the first student can be picked from
const rowsOffered = 40;

const asValue = (column: number | null) => (column === null ? none : String(column));
const asColumn = (value: string) => (value === none ? null : Number(value));

// shows which column the app found for each thing and lets the advisor
// correct them, including which columns are courses and their codes
export function LayoutStep({
  opened,
  layout,
  version,
  upload,
}: {
  readonly opened: OpenedResultSheet;
  readonly layout: LayoutChoice;
  readonly version: number;
  readonly upload: ResultImport;
}) {
  const [firstDataRow, setFirstDataRow] = useState(String(layout.firstDataRow));
  const [regNumber, setRegNumber] = useState(String(layout.regNumber));
  const [name, setName] = useState(asValue(layout.name));
  const [previousGpa, setPreviousGpa] = useState(asValue(layout.previousGpa));
  const [gpa, setGpa] = useState(asValue(layout.gpa));
  const [cgpa, setCgpa] = useState(asValue(layout.cgpa));
  const [decimalPlaces, setDecimalPlaces] = useState(String(layout.decimalPlaces));
  const [codes, setCodes] = useState<Record<number, string>>(Object.fromEntries(layout.courses.map((course) => [course.column, course.code])));

  const columnOptions: SelectOption[] = opened.columns.map((column) => ({
    value: String(column.index),
    label: column.sample ? `${column.label} (${column.sample})` : column.label,
  }));
  const withNone: SelectOption[] = [{ value: none, label: "None" }, ...columnOptions];
  const rowOptions: SelectOption[] = Array.from({ length: Math.min(opened.rowCount, rowsOffered) }, (_, index) => ({
    value: String(index),
    label: `Row ${index + 1}`,
  }));
  const placesOptions: SelectOption[] = [0, 1, 2, 3, 4].map((places) => ({ value: String(places), label: String(places) }));

  // the columns left over for courses: everything not picked for something else
  const taken = new Set([regNumber, name, previousGpa, gpa, cgpa].filter((value) => value !== none).map(Number));
  const courseColumns = opened.columns.filter((column) => !taken.has(column.index));

  const choice = (): LayoutChoice => ({
    firstDataRow: Number(firstDataRow),
    regNumber: Number(regNumber),
    name: asColumn(name),
    previousGpa: asColumn(previousGpa),
    gpa: asColumn(gpa),
    cgpa: asColumn(cgpa),
    decimalPlaces: Number(decimalPlaces),
    courses: courseColumns.flatMap((column) => {
      const code = (codes[column.index] ?? "").trim();
      return code === "" ? [] : [{ column: column.index, code }];
    }),
  });

  return (
    <div className={styles.step}>
      <p>
        {opened.fileName}, sheet {opened.sheetName}
      </p>
      {!opened.isConfident && version === 0 && (
        <div className={styles.part}>
          <p>Some columns couldn&apos;t be found from the titles. Check them below, or let the AI read the titles. Only the title rows are sent, never students.</p>
          <div>
            <Button isBusy={upload.isBusy} busyText="Asking the AI" onClick={() => void upload.askAi(opened, version)}>
              Find columns with AI
            </Button>
          </div>
        </div>
      )}
      {version > 0 && <p>The AI filled in the columns below. Check them before going on.</p>}

      <div className={rowStyles.row}>
        <SelectField label="Students start on" value={firstDataRow} options={rowOptions} onChange={setFirstDataRow} />
        <SelectField label="Reg number" value={regNumber} options={columnOptions} onChange={setRegNumber} />
        <SelectField label="Name" value={name} options={withNone} onChange={setName} />
      </div>
      <div className={rowStyles.row}>
        <SelectField label="Previous GPA" value={previousGpa} options={withNone} onChange={setPreviousGpa} />
        <SelectField label="GPA" value={gpa} options={withNone} onChange={setGpa} />
        <SelectField label="CGPA" value={cgpa} options={withNone} onChange={setCgpa} />
        <SelectField label="GPA decimal places" value={decimalPlaces} options={placesOptions} onChange={setDecimalPlaces} />
      </div>

      <div className={styles.part}>
        <h3>Courses</h3>
        <p>Give each course column its code. Leave the code empty for columns that aren&apos;t courses.</p>
        <div className={tableStyles.wrapper}>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>Column</th>
                <th>First value</th>
                <th>Course code</th>
              </tr>
            </thead>
            <tbody>
              {courseColumns.map((column) => (
                <tr key={column.index}>
                  <td>{column.label}</td>
                  <td>{column.sample || "-"}</td>
                  <td>
                    <TextField
                      label={`Course code for ${column.label}`}
                      isLabelHidden
                      value={codes[column.index] ?? ""}
                      onChange={(value) => setCodes((current) => ({ ...current, [column.index]: value }))}
                      maxLength={20}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.buttons}>
        <Button kind="main" isBusy={upload.isBusy} busyText="Comparing" onClick={() => void upload.showChanges(opened, choice())}>
          Show changes
        </Button>
        <Button kind="quiet" onClick={upload.close}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
