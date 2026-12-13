"use client";

import type { AdvisorListItem } from "@sentportal/shared";
import { useState } from "react";
import { Button } from "../../components/button";
import styles from "../../components/data-table.module.css";
import { TextField } from "../../components/text-field";
import type { DepartmentAdmin } from "../admin/use-department-admin";

// one advisor's row while their name and email are being corrected
export function EditAdvisorRow({
  admin,
  advisor,
  onDone,
}: {
  readonly admin: DepartmentAdmin;
  readonly advisor: AdvisorListItem;
  readonly onDone: () => void;
}) {
  const [name, setName] = useState(advisor.name);
  const [email, setEmail] = useState(advisor.email);
  const busyLabel = `change:${advisor.id}`;

  const save = async () => {
    if (await admin.run(busyLabel, () => admin.bridge.advisors.change(advisor.id, email, name))) {
      onDone();
    }
  };

  return (
    <tr>
      <td colSpan={3}>
        <div className={styles.editFields}>
          <TextField label="Name" value={name} onChange={setName} autoFocus />
          <TextField label="Email" type="email" value={email} onChange={setEmail} />
        </div>
      </td>
      <td>
        <div className={styles.actions}>
          <Button kind="main" onClick={save} isBusy={admin.busyWith === busyLabel} busyText="Saving">
            Save
          </Button>
          <Button kind="quiet" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </td>
    </tr>
  );
}
