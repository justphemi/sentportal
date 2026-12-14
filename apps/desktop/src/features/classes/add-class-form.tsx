"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../../components/button";
import { TextField } from "../../components/text-field";
import rowStyles from "../../components/form-row.module.css";
import type { DepartmentAdmin } from "../admin/use-department-admin";

// adds an older class by its entry session, e.g. a class that graduated
// before the department started using sentportal and still needs transcripts
export function AddClassForm({ admin }: { readonly admin: DepartmentAdmin }) {
  const [entrySession, setEntrySession] = useState("");

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (await admin.run("add-class", () => admin.bridge.classes.add(entrySession))) {
      setEntrySession("");
    }
  };

  return (
    <form className={rowStyles.row} onSubmit={add} noValidate>
      <TextField label="Set (entry session)" placeholder="2022/2023" value={entrySession} onChange={setEntrySession} />
      <Button type="submit" isBusy={admin.busyWith === "add-class"} busyText="Adding">
        Add older set
      </Button>
    </form>
  );
}
