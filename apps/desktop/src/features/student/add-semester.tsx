"use client";

import { semesterLabels } from "@sentportal/shared";
import { useState } from "react";
import type { StudentPage } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import rowStyles from "../../components/form-row.module.css";
import { SelectField } from "../../components/select-field";
import { SemesterEditor } from "./semester-editor";
import { useSaving } from "./use-saving";

// adds a semester's results by hand, for a semester with none saved
export function AddSemester({ page, onSaved }: { readonly page: StudentPage; readonly onSaved: () => void }) {
  const bridge = useBridge();
  const options = page.semestersWithout.map((each) => ({
    value: `${each.session}|${each.semester}`,
    label: `${each.session}, ${semesterLabels[each.semester].toLowerCase()}, ${each.level} level`,
  }));
  const [chosen, setChosen] = useState(options[0]?.value ?? "");
  const [isAdding, setIsAdding] = useState(false);
  const saving = useSaving(() => {
    setIsAdding(false);
    onSaved();
  });

  if (options.length === 0) {
    return null;
  }
  const [session = "", semester = "first"] = chosen.split("|");

  if (isAdding) {
    return (
      <SemesterEditor
        start={{ session, semester: semester === "second" ? "second" : "first", previousGpa: "", gpa: "", cgpa: "", courses: [{ code: "", grade: "A" }] }}
        isSaving={saving.isSaving}
        problem={saving.problem}
        onSave={(edit, reason) => void saving.save(() => bridge.records.saveSemester(page.record.cohortId, page.record.studentId, edit, reason))}
        onCancel={() => setIsAdding(false)}
      />
    );
  }
  return (
    <div className={rowStyles.row}>
      <SelectField label="Add results by hand for" value={chosen} options={options} onChange={setChosen} />
      <Button onClick={() => setIsAdding(true)}>Add results</Button>
    </div>
  );
}
