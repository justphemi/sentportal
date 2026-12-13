"use client";

import { useState } from "react";
import { useAppState } from "../../app-state/app-state-provider";
import { ScreenGate } from "../../app-state/screen-gate";
import { CenteredPanel } from "../../components/centered-panel";
import { CodeStep } from "../../features/login/code-step";
import { EmailStep } from "../../features/login/email-step";

// the login page: email, then code. that's all.
export default function LoginPage() {
  const { setState } = useAppState();
  const [emailWaitingForCode, setEmailWaitingForCode] = useState<string | null>(null);
  const [lastEmail, setLastEmail] = useState("");

  return (
    <ScreenGate allow="logged-out">
      {() => (
        <CenteredPanel>
          {emailWaitingForCode === null ? (
            <EmailStep
              startingEmail={lastEmail}
              onCodeSent={(email) => {
                setLastEmail(email);
                setEmailWaitingForCode(email);
              }}
            />
          ) : (
            <CodeStep
              email={emailWaitingForCode}
              onLoggedIn={setState}
              onUseAnotherEmail={() => setEmailWaitingForCode(null)}
            />
          )}
        </CenteredPanel>
      )}
    </ScreenGate>
  );
}
