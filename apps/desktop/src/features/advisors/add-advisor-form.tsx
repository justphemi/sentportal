"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../../components/button";
import { TextField } from "../../components/text-field";
import rowStyles from "../../components/form-row.module.css";
import type { DepartmentAdmin } from "../admin/use-department-admin";

// adds a class advisor. once added, they can log in with this email;
// their computer then waits for the hod's approval like any other.
export function AddAdvisorForm({ admin }: { readonly admin: DepartmentAdmin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (await admin.run("add-advisor", () => admin.bridge.advisors.add(email, name))) {
      setName("");
      setEmail("");
    }
  };

  return (
    <form className={rowStyles.row} onSubmit={add} noValidate>
      <TextField label="Name" autoComplete="off" value={name} onChange={setName} />
      <TextField label="Email" type="email" autoComplete="off" value={email} onChange={setEmail} />
      <Button type="submit" isBusy={admin.busyWith === "add-advisor"} busyText="Adding">
        Add advisor
      </Button>
    </form>
  );
}
