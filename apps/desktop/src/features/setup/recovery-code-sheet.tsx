"use client";

import { useState } from "react";
import { Button } from "../../components/button";
import formStyles from "../../components/form-stack.module.css";
import styles from "./recovery-code-sheet.module.css";

// shows the recovery code exactly once, with a way to print it. the hod has
// to tick that they've kept it before moving on, because it can't be shown again.
export function RecoveryCodeSheet({ recoveryCode, onKept }: { readonly recoveryCode: string; readonly onKept: () => void }) {
  const [hasKeptIt, setHasKeptIt] = useState(false);
  const setUpOn = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className={formStyles.stack}>
      <div className={`${styles.sheet} printable`}>
        <h2>SENTPORTAL recovery code</h2>
        <p className={styles.code}>{recoveryCode}</p>
        <p className={styles.small}>
          Department of Software Engineering, FUTO. Created {setUpOn}. Keep this somewhere safe and private. It is the only
          way back into the department's data if every approved computer is lost.
        </p>
      </div>

      <p>This code will not be shown again. Print it or write it down now.</p>

      <div className={formStyles.actions}>
        <Button onClick={() => window.print()}>Print</Button>
      </div>

      <label className={styles.confirm}>
        <input type="checkbox" checked={hasKeptIt} onChange={(event) => setHasKeptIt(event.target.checked)} />
        <span>I have printed or written down the recovery code and put it somewhere safe.</span>
      </label>

      <div className={formStyles.actions}>
        <Button kind="main" disabled={!hasKeptIt} onClick={onKept}>
          Continue
        </Button>
      </div>
    </div>
  );
}
