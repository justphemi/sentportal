"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../../components/button";
import { TextField } from "../../components/text-field";
import rowStyles from "../../components/form-row.module.css";
import type { DepartmentAdmin } from "../admin/use-department-admin";

// adds a class by its entry session, e.g. classes that were already
// running before the department started using sentportal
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
      <TextField label="Entry session" placeholder="2022/2023" value={entrySession} onChange={setEntrySession} />
      <Button type="submit" isBusy={admin.busyWith === "add-class"} busyText="Adding">
        Add class
      </Button>
    </form>
  );
}
