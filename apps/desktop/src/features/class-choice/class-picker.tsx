"use client";

import { standingLabel } from "@sentportal/shared";
import type { ClassRow } from "../../../electron/bridge/bridge-types";
import { SelectField } from "../../components/select-field";

// the hod's choice of which class to look at
export function ClassPicker({
  classes,
  chosenId,
  onChoose,
  disabled,
}: {
  readonly classes: readonly ClassRow[];
  readonly chosenId: string | null;
  readonly onChoose: (cohortId: string) => void;
  readonly disabled: boolean;
}) {
  const options = classes.map((row) => ({
    value: row.id,
    label: `${row.entrySession ?? "Unreadable"}${row.standing ? `, ${standingLabel(row.standing)}` : ""}`,
  }));
  return <SelectField label="Class" value={chosenId ?? ""} options={options} onChange={onChoose} disabled={disabled} />;
}
