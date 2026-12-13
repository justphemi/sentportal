"use client";

import { useState } from "react";
import type { CourseRow } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import rowStyles from "../../components/form-row.module.css";
import styles from "../../components/import-steps.module.css";
import { ProblemText } from "../../components/problem-text";
import { SelectField } from "../../components/select-field";
import { TextArea } from "../../components/text-area";
import { TextField } from "../../components/text-field";
import { useSaving } from "../student/use-saving";

// gives a course a title from a session onwards. titles for earlier
// sessions stay as they are, so old transcripts keep their old titles.
export function CourseTitleForm({
  course,
  sessions,
  onDone,
}: {
  readonly course: CourseRow;
  readonly sessions: readonly string[];
  readonly onDone: (saved: boolean) => void;
}) {
  const bridge = useBridge();
  const [title, setTitle] = useState(course.currentTitle ?? "");
  // a course's first title usually covers it from when it was first seen
  const [fromSession, setFromSession] = useState(course.titles.length === 0 ? course.firstSeenSession : (sessions[0] ?? ""));
  const [reason, setReason] = useState("");
  const saving = useSaving(() => onDone(true));
  const options = sessions.map((session) => ({ value: session, label: session }));
  if (!sessions.includes(fromSession)) options.push({ value: fromSession, label: fromSession });

  return (
    <div className={styles.step}>
      <div className={rowStyles.row}>
        <TextField label={`Title of ${course.code}`} value={title} onChange={setTitle} maxLength={200} />
        <SelectField label="From session" value={fromSession} options={options} onChange={setFromSession} />
      </div>
      <div className={styles.reason}>
        <TextArea label="Reason for this change" value={reason} onChange={setReason} maxLength={500} />
      </div>
      <ProblemText message={saving.problem} />
      <div className={styles.buttons}>
        <Button
          kind="main"
          isBusy={saving.isSaving}
          busyText="Saving"
          onClick={() => void saving.save(() => bridge.courses.setTitle(course.courseId, title, fromSession, reason))}
        >
          Save title
        </Button>
        <Button kind="quiet" onClick={() => onDone(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
