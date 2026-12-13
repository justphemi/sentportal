"use client";

import { useState } from "react";
import type { StudentRecord } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import rowStyles from "../../components/form-row.module.css";
import styles from "../../components/import-steps.module.css";
import { ProblemText } from "../../components/problem-text";
import { TextArea } from "../../components/text-area";
import { TextField } from "../../components/text-field";
import { useSaving } from "./use-saving";

// the student's reg number, class, name and email, and changing the name
// or email by hand with a reason. the reg number is the student's id and
// can't be changed here.
export function StudentDetails({ record, onSaved }: { readonly record: StudentRecord; readonly onSaved: () => void }) {
  const bridge = useBridge();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(record.name);
  const [email, setEmail] = useState(record.email ?? "");
  const [reason, setReason] = useState("");
  const saving = useSaving(() => {
    setIsEditing(false);
    setReason("");
    onSaved();
  });

  return (
    <>
      <p>
        {record.regNumber}, class of {record.entrySession}
        {record.standing ? `, ${record.standing}` : ""}. Email: {record.email ?? "none"}.
      </p>
      {!isEditing ? (
        <div>
          <Button kind="quiet" onClick={() => setIsEditing(true)}>
            Change name or email
          </Button>
        </div>
      ) : (
        <div className={styles.step}>
          <div className={rowStyles.row}>
            <TextField label="Name" value={name} onChange={setName} maxLength={120} />
            <TextField label="Email" value={email} onChange={setEmail} maxLength={320} />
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
              onClick={() => void saving.save(() => bridge.records.editStudent(record.cohortId, record.studentId, name, email, reason))}
            >
              Save
            </Button>
            <Button kind="quiet" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
