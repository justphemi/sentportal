"use client";

import { useState } from "react";
import type { ColumnChoice, OpenedClassList } from "../../../../electron/bridge/bridge-types";
import { Button } from "../../../components/button";
import rowStyles from "../../../components/form-row.module.css";
import { SelectField, type SelectOption } from "../../../components/select-field";
import styles from "../../../components/import-steps.module.css";
import type { ClassListImport } from "./use-class-list-import";

// "none" in a drop down that may be left empty
const none = "";

// how many rows from the top the titles can be picked from
const rowsOfferedForTitles = 15;

// shows which columns the app found and lets the advisor correct them
// before anything is compared
export function ColumnStep({ opened, upload }: { readonly opened: OpenedClassList; readonly upload: ClassListImport }) {
  const detected = opened.detected;
  const [headerRow, setHeaderRow] = useState(detected?.headerRow === null || !detected ? none : String(detected.headerRow));
  const [regNumber, setRegNumber] = useState(detected ? String(detected.regNumber) : none);
  const [nameParts, setNameParts] = useState<string[]>([0, 1, 2].map((part) => (detected?.nameParts[part] ?? none).toString()));
  const [email, setEmail] = useState(detected?.email === null || !detected ? none : String(detected.email));

  const columnOptions: SelectOption[] = opened.columns.map((column) => ({
    value: String(column.index),
    label: column.sample ? `${column.label} (${column.sample})` : column.label,
  }));
  const withNone = (label: string): SelectOption[] => [{ value: none, label }, ...columnOptions];
  const rowOptions: SelectOption[] = [
    { value: none, label: "No titles" },
    ...Array.from({ length: Math.min(opened.rowCount, rowsOfferedForTitles) }, (_, index) => ({
      value: String(index),
      label: `Row ${index + 1}`,
    })),
  ];

  const chosenNameParts = nameParts.filter((part) => part !== none).map(Number);
  const canContinue = regNumber !== none && chosenNameParts.length > 0;

  const choice = (): ColumnChoice => ({
    headerRow: headerRow === none ? null : Number(headerRow),
    regNumber: Number(regNumber),
    nameParts: chosenNameParts,
    email: email === none ? null : Number(email),
  });

  const setNamePart = (part: number, value: string) => setNameParts((parts) => parts.map((old, index) => (index === part ? value : old)));

  return (
    <div className={styles.step}>
      <p>
        {opened.fileName}, sheet {opened.sheetName}
      </p>
      {!detected && <p>The columns couldn&apos;t be found automatically. Pick them below.</p>}
      <div className={rowStyles.row}>
        <SelectField label="Titles are on" value={headerRow} options={rowOptions} onChange={setHeaderRow} />
        <SelectField label="Reg number" value={regNumber} options={withNone("Pick a column")} onChange={setRegNumber} />
      </div>
      <div className={rowStyles.row}>
        <SelectField label="Name" value={nameParts[0] ?? none} options={withNone("Pick a column")} onChange={(value) => setNamePart(0, value)} />
        <SelectField label="Name, second part" value={nameParts[1] ?? none} options={withNone("None")} onChange={(value) => setNamePart(1, value)} />
        <SelectField label="Name, third part" value={nameParts[2] ?? none} options={withNone("None")} onChange={(value) => setNamePart(2, value)} />
      </div>
      <div className={rowStyles.row}>
        <SelectField label="Email" value={email} options={withNone("None")} onChange={setEmail} />
      </div>
      <div className={styles.buttons}>
        <Button kind="main" disabled={!canContinue} isBusy={upload.isBusy} busyText="Comparing" onClick={() => void upload.showChanges(opened, choice())}>
          Show changes
        </Button>
        <Button kind="quiet" onClick={upload.close}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
