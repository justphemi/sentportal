"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { AppState } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import formStyles from "../../components/form-stack.module.css";
import { ProblemText } from "../../components/problem-text";
import { TextField } from "../../components/text-field";
import { messageFor } from "../../messages/failure-messages";

// the hod types the printed recovery code to approve this new computer
// without needing another approved computer
export function RecoverForm({ onRecovered }: { readonly onRecovered: (state: AppState) => void }) {
  const bridge = useBridge();
  const [code, setCode] = useState("");
  const [isRecovering, setIsRecovering] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const recover = async (event: FormEvent) => {
    event.preventDefault();
    setIsRecovering(true);
    setProblem(null);
    const result = await bridge.setup.recoverWithCode(code);
    setIsRecovering(false);
    if (result.ok) {
      onRecovered(result.value);
    } else {
      setProblem(messageFor(result.reason));
    }
  };

  return (
    <form className={formStyles.stack} onSubmit={recover} noValidate>
      <TextField
        label="Recovery code"
        autoFocus
        isMonospace
        autoComplete="off"
        spellCheck={false}
        value={code}
        onChange={(typed) => setCode(typed.toUpperCase())}
      />
      <p className={formStyles.note}>Dashes and spaces don't matter.</p>
      <ProblemText message={problem} />
      <div className={formStyles.actions}>
        <Button type="submit" kind="main" isBusy={isRecovering} busyText="Checking">
          Approve this computer
        </Button>
        <Link href="/waiting/">Back</Link>
      </div>
    </form>
  );
}
