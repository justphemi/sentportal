"use client";

import { useState, type FormEvent } from "react";
import type { AppState } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import { ProblemText } from "../../components/problem-text";
import { TextField } from "../../components/text-field";
import { messageFor } from "../../messages/failure-messages";
import styles from "../../components/form-stack.module.css";

// step two of logging in: type the six digit code from the email
export function CodeStep({
  email,
  onLoggedIn,
  onUseAnotherEmail,
}: {
  readonly email: string;
  readonly onLoggedIn: (state: AppState) => void;
  readonly onUseAnotherEmail: () => void;
}) {
  const bridge = useBridge();
  const [code, setCode] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState(`A code was sent to ${email}.`);

  // only digits, at most six, whatever was typed or pasted
  const typeCode = (typed: string) => setCode(typed.replace(/\D/g, "").slice(0, 6));

  const logIn = async (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== 6) {
      setProblem("Enter the 6 digit code.");
      return;
    }
    setIsChecking(true);
    setProblem(null);
    const result = await bridge.login.verifyCode(email, code);
    setIsChecking(false);
    if (result.ok) {
      onLoggedIn(result.value);
    } else {
      setProblem(messageFor(result.reason));
    }
  };

  const sendAnotherCode = async () => {
    setIsResending(true);
    setProblem(null);
    const result = await bridge.login.requestCode(email);
    setIsResending(false);
    if (result.ok) {
      setCode("");
      setNote(`A new code was sent to ${email}.`);
    } else {
      setProblem(messageFor(result.reason));
    }
  };

  return (
    <form className={styles.stack} onSubmit={logIn} noValidate>
      <p className={styles.note}>{note}</p>
      <TextField
        label="Code"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        isMonospace
        value={code}
        onChange={typeCode}
      />
      <ProblemText message={problem} />
      <div className={styles.actions}>
        <Button type="submit" kind="main" isBusy={isChecking} busyText="Checking">
          Log in
        </Button>
        <Button kind="quiet" onClick={sendAnotherCode} isBusy={isResending} busyText="Sending">
          Send another code
        </Button>
        <Button kind="quiet" onClick={onUseAnotherEmail}>
          Use another email
        </Button>
      </div>
    </form>
  );
}
