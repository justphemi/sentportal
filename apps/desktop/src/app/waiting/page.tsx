"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAppState } from "../../app-state/app-state-provider";
import { ScreenGate } from "../../app-state/screen-gate";
import { useBridge } from "../../bridge/use-bridge";
import { Button } from "../../components/button";
import { CenteredPanel } from "../../components/centered-panel";
import styles from "../../components/form-stack.module.css";

// how often to check whether the hod has approved this computer
const checkEveryMilliseconds = 15_000;

// shown on a computer the hod hasn't approved yet. it checks by itself
// every few seconds and moves on as soon as it's approved.
export default function WaitingPage() {
  const bridge = useBridge();
  const { refresh } = useAppState();
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => void refresh(), checkEveryMilliseconds);
    return () => clearInterval(timer);
  }, [refresh]);

  const checkNow = async () => {
    setIsChecking(true);
    await refresh();
    setIsChecking(false);
  };

  const logOut = async () => {
    await bridge.login.logOut();
    await refresh();
  };

  return (
    <ScreenGate allow="waiting">
      {(state) => (
        <CenteredPanel>
          <div className={styles.stack}>
            <p>This computer is waiting for the HOD to approve it.</p>
            <p className={styles.note}>Logged in as {state.account.email}</p>
            <div className={styles.actions}>
              <Button kind="main" onClick={checkNow} isBusy={isChecking} busyText="Checking">
                Check again
              </Button>
              <Button kind="quiet" onClick={logOut}>
                Log out
              </Button>
            </div>
            {state.canRecover && (
              <p>
                <Link href="/recover/">Use the recovery code</Link>
              </p>
            )}
          </div>
        </CenteredPanel>
      )}
    </ScreenGate>
  );
}
