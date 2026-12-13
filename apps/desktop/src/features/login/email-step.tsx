"use client";

import { useState, type FormEvent } from "react";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import { ProblemText } from "../../components/problem-text";
import { TextField } from "../../components/text-field";
import { messageFor } from "../../messages/failure-messages";
import styles from "../../components/form-stack.module.css";

// step one of logging in: type an email and ask for a code
export function EmailStep({ startingEmail, onCodeSent }: { readonly startingEmail: string; readonly onCodeSent: (email: string) => void }) {
  const bridge = useBridge();
  const [email, setEmail] = useState(startingEmail);
  const [isSending, setIsSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const sendCode = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (trimmedEmail === "") {
      setProblem("Enter your email.");
      return;
    }
    setIsSending(true);
    setProblem(null);
    const result = await bridge.login.requestCode(trimmedEmail);
    setIsSending(false);
    if (result.ok) {
      onCodeSent(trimmedEmail);
    } else {
      setProblem(messageFor(result.reason));
    }
  };

  return (
    <form className={styles.stack} onSubmit={sendCode} noValidate>
      <TextField label="Email" type="email" autoComplete="email" autoFocus value={email} onChange={setEmail} />
      <ProblemText message={problem} />
      <div className={styles.actions}>
        <Button type="submit" kind="main" isBusy={isSending} busyText="Sending">
          Send code
        </Button>
      </div>
    </form>
  );
}
