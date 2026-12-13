"use client";

import { useState } from "react";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import formStyles from "../../components/form-stack.module.css";
import { ProblemText } from "../../components/problem-text";
import { messageFor } from "../../messages/failure-messages";

// the one button that sets up the department. what it does is said plainly,
// because the hod is trusting this computer with the department's key.
export function SetUpDepartment({ onSetUp }: { readonly onSetUp: (recoveryCode: string) => void }) {
  const bridge = useBridge();
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const setUp = async () => {
    setIsSettingUp(true);
    setProblem(null);
    const result = await bridge.setup.setUpDepartment();
    setIsSettingUp(false);
    if (result.ok) {
      onSetUp(result.value.recoveryCode);
    } else {
      setProblem(messageFor(result.reason));
    }
  };

  return (
    <div className={formStyles.stack}>
      <p>
        Setting up creates the department's encryption key on this computer. Every student record will be encrypted with it
        before it is saved, and the server never sees it.
      </p>
      <p>You will get a recovery code to print and keep safe. This computer becomes the first approved computer.</p>
      <ProblemText message={problem} />
      <div className={formStyles.actions}>
        <Button kind="main" onClick={setUp} isBusy={isSettingUp} busyText="Setting up">
          Set up
        </Button>
      </div>
    </div>
  );
}
