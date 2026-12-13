"use client";

import { useEffect, useState } from "react";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import styles from "../../components/import-steps.module.css";
import { ProblemText } from "../../components/problem-text";
import { messageFor } from "../../messages/failure-messages";
import { RecoveryCodeSheet } from "../setup/recovery-code-sheet";

type Stage = "idle" | "asking" | "changing" | { readonly recoveryCode: string } | "done";

// changing the department key, after revoking a computer that may have
// been lost or misused: that computer saw the old key. everything is
// encrypted again with a new key, and the old recovery code stops working.
export function KeyChangeSection() {
  const bridge = useBridge();
  const [stage, setStage] = useState<Stage>("idle");
  const [isUnfinished, setIsUnfinished] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void bridge.keyChange.isUnderWay().then((result) => {
      if (result.ok) setIsUnfinished(result.value);
    });
  }, [bridge]);

  const change = async () => {
    setStage("changing");
    setProblem(null);
    const result = await bridge.keyChange.run();
    if (result.ok) {
      setIsUnfinished(false);
      setStage({ recoveryCode: result.value.recoveryCode });
    } else {
      setProblem(messageFor(result.reason));
      setIsUnfinished(true);
      setStage("idle");
    }
  };

  if (typeof stage === "object") {
    return (
      <section>
        <h2>New recovery code</h2>
        <p>The department key was changed. Your old recovery code no longer works; this one replaces it.</p>
        <RecoveryCodeSheet recoveryCode={stage.recoveryCode} onKept={() => setStage("done")} />
      </section>
    );
  }

  return (
    <section>
      <h2>Department key</h2>
      {isUnfinished ? (
        <p>A change of the department key was started and didn't finish. Nobody can save anything until it does.</p>
      ) : (
        <p>
          If a computer was lost, stolen or used by someone who shouldn't have it, revoke it above, then change the department key. Everything is
          encrypted again with a new key that the revoked computer never had. Every approved computer gets the new key by itself.
        </p>
      )}
      <div className={styles.step}>
        {stage === "asking" ? (
          <>
            <p>
              While it runs, nobody can save anything. It takes a minute or so; keep the app open. At the end you get a new recovery code to print, and the old
              one stops working.
            </p>
            <div className={styles.buttons}>
              <Button kind="main" onClick={() => void change()}>
                Change it now
              </Button>
              <Button kind="quiet" onClick={() => setStage("idle")}>
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <div>
            <Button kind={isUnfinished ? "main" : "plain"} isBusy={stage === "changing"} busyText="Changing the key" onClick={() => (isUnfinished ? void change() : setStage("asking"))}>
              {isUnfinished ? "Finish changing the key" : "Change the department key"}
            </Button>
          </div>
        )}
        {stage === "done" && <p role="status">Done. The new key is in use on every approved computer.</p>}
        <ProblemText message={problem} />
      </div>
    </section>
  );
}
