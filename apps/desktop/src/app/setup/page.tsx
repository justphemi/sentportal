"use client";

import { useState } from "react";
import { useAppState } from "../../app-state/app-state-provider";
import { ScreenGate } from "../../app-state/screen-gate";
import { CenteredPanel } from "../../components/centered-panel";
import { RecoveryCodeSheet } from "../../features/setup/recovery-code-sheet";
import { SetUpDepartment } from "../../features/setup/set-up-department";

// the hod's first-time setup: set up, then keep the recovery code.
//
// after setup the app state is already "ready", so the screen gate would
// move on by itself. the recovery code has to stay on screen until the hod
// confirms they kept it, so while it's showing this page renders it directly.
export default function SetupPage() {
  const { refresh } = useAppState();
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);

  if (recoveryCode) {
    return (
      <CenteredPanel isWide>
        <RecoveryCodeSheet
          recoveryCode={recoveryCode}
          onKept={() => {
            setRecoveryCode(null);
            void refresh();
          }}
        />
      </CenteredPanel>
    );
  }

  return (
    <ScreenGate allow="needs-setup">
      {() => (
        <CenteredPanel isWide>
          <SetUpDepartment onSetUp={setRecoveryCode} />
        </CenteredPanel>
      )}
    </ScreenGate>
  );
}
