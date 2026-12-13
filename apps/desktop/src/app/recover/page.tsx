"use client";

import { useAppState } from "../../app-state/app-state-provider";
import { ScreenGate } from "../../app-state/screen-gate";
import { CenteredPanel } from "../../components/centered-panel";
import { RecoverForm } from "../../features/recover/recover-form";

// the hod's own new computer, approved with the recovery code
export default function RecoverPage() {
  const { setState } = useAppState();
  return (
    <ScreenGate allow="waiting">
      {(state) =>
        state.canRecover ? (
          <CenteredPanel>
            <RecoverForm onRecovered={setState} />
          </CenteredPanel>
        ) : (
          <CenteredPanel>
            <p>Only the HOD can use a recovery code.</p>
          </CenteredPanel>
        )
      }
    </ScreenGate>
  );
}
