"use client";

import { semesterLabels } from "@sentportal/shared";
import { useState } from "react";
import type { SemesterView, StudentRecord } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import tableStyles from "../../components/data-table.module.css";
import { SemesterEditor } from "./semester-editor";
import { useSaving } from "./use-saving";

// one semester of a student's results, exactly as saved, and changing
// them by hand
export function SemesterResults({
  record,
  semester,
  onSaved,
}: {
  readonly record: StudentRecord;
  readonly semester: SemesterView;
  readonly onSaved: () => void;
}) {
  const bridge = useBridge();
  const [isEditing, setIsEditing] = useState(false);
  const saving = useSaving(() => {
    setIsEditing(false);
    onSaved();
  });

  return (
    <div className={tableStyles.wrapper}>
      <h3>
        {semester.session}, {semesterLabels[semester.semester].toLowerCase()}, {semester.level} level
      </h3>
      {isEditing ? (
        <SemesterEditor
          start={{
            session: semester.session,
            semester: semester.semester,
            previousGpa: semester.previousGpa ?? "",
            gpa: semester.gpa ?? "",
            cgpa: semester.cgpa ?? "",
            courses: semester.courses.map(({ code, grade }) => ({ code, grade })),
          }}
          isSaving={saving.isSaving}
          problem={saving.problem}
          onSave={(edit, reason) => void saving.save(() => bridge.records.saveSemester(record.cohortId, record.studentId, edit, reason))}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>Course</th>
                <th>Title</th>
                <th>Grade</th>
              </tr>
            </thead>
            <tbody>
              {semester.courses.map((course) => (
                <tr key={course.code}>
                  <td>{course.code}</td>
                  <td>{course.title ?? <span className={tableStyles.muted}>No title yet</span>}</td>
                  <td>{course.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Previous GPA {semester.previousGpa ?? "-"}, GPA {semester.gpa ?? "-"}, CGPA {semester.cgpa ?? "-"}
          </p>
          <div>
            <Button kind="quiet" onClick={() => setIsEditing(true)}>
              Change these results
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
