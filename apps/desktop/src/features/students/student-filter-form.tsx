"use client";

import { grades, semesterLabels } from "@sentportal/shared";
import type { AllRecords } from "../../../electron/bridge/bridge-types";
import rowStyles from "../../components/form-row.module.css";
import { SelectField, type SelectOption } from "../../components/select-field";
import { TextField } from "../../components/text-field";
import type { StudentFilter } from "./filter-students";

const any = (label: string, options: SelectOption[]): SelectOption[] => [{ value: "", label }, ...options];

// the filters above the students table
export function StudentFilterForm({
  records,
  filter,
  onChange,
}: {
  readonly records: AllRecords;
  readonly filter: StudentFilter;
  readonly onChange: (filter: StudentFilter) => void;
}) {
  const set = (key: keyof StudentFilter) => (value: string) => onChange({ ...filter, [key]: value });

  const classOptions = records.classes.map((row) => ({ value: row.id, label: `Class of ${row.entrySession ?? "Unreadable"}` }));
  const standings = [...new Set(records.students.map((student) => student.standing).filter((standing) => standing !== ""))].sort();
  const sessions = [...new Set(records.students.flatMap((student) => student.semesters.map((semester) => semester.session)))].sort().reverse();

  return (
    <>
      <div className={rowStyles.row}>
        <TextField label="Search name or reg number" value={filter.search} onChange={set("search")} maxLength={120} />
        {records.classes.length > 1 && <SelectField label="Class" value={filter.cohortId} options={any("All classes", classOptions)} onChange={set("cohortId")} />}
        <SelectField
          label="Standing"
          value={filter.standing}
          options={any("Any", standings.map((standing) => ({ value: standing, label: standing })))}
          onChange={set("standing")}
        />
      </div>
      <div className={rowStyles.row}>
        <SelectField label="Session" value={filter.session} options={any("Any", sessions.map((session) => ({ value: session, label: session })))} onChange={set("session")} />
        <SelectField
          label="Semester"
          value={filter.semester}
          options={any("Any", (["first", "second"] as const).map((value) => ({ value, label: semesterLabels[value] })))}
          onChange={set("semester")}
        />
        <TextField label="Course code" value={filter.courseCode} onChange={set("courseCode")} maxLength={20} placeholder="SEN 301" />
        <SelectField label="Grade" value={filter.grade} options={any("Any", grades.map((grade) => ({ value: grade, label: grade })))} onChange={set("grade")} />
      </div>
      <div className={rowStyles.row}>
        <TextField label="Lowest CGPA" value={filter.lowestCgpa} onChange={set("lowestCgpa")} inputMode="decimal" maxLength={5} />
        <TextField label="Highest CGPA" value={filter.highestCgpa} onChange={set("highestCgpa")} inputMode="decimal" maxLength={5} />
      </div>
    </>
  );
}
