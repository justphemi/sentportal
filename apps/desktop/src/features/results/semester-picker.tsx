"use client";

import { semesterLabels, type Semester, type StudiedSession } from "@sentportal/shared";
import rowStyles from "../../components/form-row.module.css";
import { SelectField } from "../../components/select-field";

// the session and semester whose results are shown
export function SemesterPicker({
  sessions,
  session,
  semester,
  onSession,
  onSemester,
  disabled,
}: {
  readonly sessions: readonly StudiedSession[];
  readonly session: string | null;
  readonly semester: Semester;
  readonly onSession: (session: string) => void;
  readonly onSemester: (semester: Semester) => void;
  readonly disabled: boolean;
}) {
  const sessionOptions = sessions.map((each) => ({ value: each.session, label: `${each.session}, ${each.level} level` }));
  const semesterOptions = (["first", "second"] as const).map((value) => ({ value, label: semesterLabels[value] }));
  return (
    <div className={rowStyles.row}>
      <SelectField label="Session" value={session ?? ""} options={sessionOptions} onChange={onSession} disabled={disabled} />
      <SelectField
        label="Semester"
        value={semester}
        options={semesterOptions}
        onChange={(value) => onSemester(value === "second" ? "second" : "first")}
        disabled={disabled}
      />
    </div>
  );
}
