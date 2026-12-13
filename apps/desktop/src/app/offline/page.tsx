"use client";

import { useState } from "react";
import { useAppState } from "../../app-state/app-state-provider";
import { ScreenGate } from "../../app-state/screen-gate";
import { Button } from "../../components/button";
import { CenteredPanel } from "../../components/centered-panel";
import styles from "../../components/form-stack.module.css";

// shown when the server can't be reached. once results are saved on this
// computer, the app will open them offline instead of stopping here.
export default function OfflinePage() {
  const { refresh } = useAppState();
  const [isTrying, setIsTrying] = useState(false);

  const tryAgain = async () => {
    setIsTrying(true);
    await refresh();
    setIsTrying(false);
  };

  return (
    <ScreenGate allow="offline">
      {() => (
        <CenteredPanel>
          <div className={styles.stack}>
            <p>Can't reach the SENTPORTAL server. Check the internet connection.</p>
            <div className={styles.actions}>
              <Button kind="main" onClick={tryAgain} isBusy={isTrying} busyText="Trying">
                Try again
              </Button>
            </div>
          </div>
        </CenteredPanel>
      )}
    </ScreenGate>
  );
}
