"use client";

import { grades } from "@sentportal/shared";
import { useState } from "react";
import type { SemesterEdit } from "../../../electron/bridge/bridge-types";
import { Button } from "../../components/button";
import tableStyles from "../../components/data-table.module.css";
import rowStyles from "../../components/form-row.module.css";
import styles from "../../components/import-steps.module.css";
import { ProblemText } from "../../components/problem-text";
import { SelectField } from "../../components/select-field";
import { TextArea } from "../../components/text-area";
import { TextField } from "../../components/text-field";

type CourseLine = { readonly key: number; readonly code: string; readonly grade: string };

const gradeOptions = grades.map((grade) => ({ value: grade, label: grade }));

// one semester's results as a form: change a grade, remove or add a course,
// change the gpa values, and give a reason. nothing is worked out here;
// the gpa values are saved as typed.
export function SemesterEditor({
  start,
  isSaving,
  problem,
  onSave,
  onCancel,
}: {
  readonly start: SemesterEdit;
  readonly isSaving: boolean;
  readonly problem: string | null;
  readonly onSave: (edit: SemesterEdit, reason: string) => void;
  readonly onCancel: () => void;
}) {
  const [courses, setCourses] = useState<CourseLine[]>(start.courses.map((course, key) => ({ key, ...course })));
  const [nextKey, setNextKey] = useState(start.courses.length);
  const [previousGpa, setPreviousGpa] = useState(start.previousGpa);
  const [gpa, setGpa] = useState(start.gpa);
  const [cgpa, setCgpa] = useState(start.cgpa);
  const [reason, setReason] = useState("");

  const change = (key: number, part: Partial<CourseLine>) =>
    setCourses((lines) => lines.map((line) => (line.key === key ? { ...line, ...part } : line)));
  const addCourse = () => {
    setCourses((lines) => [...lines, { key: nextKey, code: "", grade: "A" }]);
    setNextKey(nextKey + 1);
  };

  const edit = (): SemesterEdit => ({
    session: start.session,
    semester: start.semester,
    previousGpa,
    gpa,
    cgpa,
    courses: courses.map(({ code, grade }) => ({ code, grade })),
  });

  return (
    <div className={styles.step}>
      <div className={tableStyles.wrapper}>
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th>Course</th>
              <th>Grade</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {courses.map((line, index) => (
              <tr key={line.key}>
                <td>
                  <TextField label={`Course code, line ${index + 1}`} isLabelHidden value={line.code} onChange={(code) => change(line.key, { code })} maxLength={20} />
                </td>
                <td>
                  <SelectField label={`Grade, line ${index + 1}`} isLabelHidden value={line.grade} options={gradeOptions} onChange={(grade) => change(line.key, { grade })} />
                </td>
                <td>
                  <Button kind="quiet" onClick={() => setCourses((lines) => lines.filter((each) => each.key !== line.key))}>
                    Remove
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <Button onClick={addCourse}>Add a course</Button>
      </div>
      <div className={rowStyles.row}>
        <TextField label="Previous GPA" value={previousGpa} onChange={setPreviousGpa} inputMode="decimal" maxLength={8} />
        <TextField label="GPA" value={gpa} onChange={setGpa} inputMode="decimal" maxLength={8} />
        <TextField label="CGPA" value={cgpa} onChange={setCgpa} inputMode="decimal" maxLength={8} />
      </div>
      <div className={styles.reason}>
        <TextArea label="Reason for this change" value={reason} onChange={setReason} maxLength={500} />
      </div>
      <ProblemText message={problem} />
      <div className={styles.buttons}>
        <Button kind="main" isBusy={isSaving} busyText="Saving" onClick={() => onSave(edit(), reason)}>
          Save
        </Button>
        <Button kind="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
