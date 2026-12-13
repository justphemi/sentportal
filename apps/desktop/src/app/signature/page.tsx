"use client";

import { useEffect, useState } from "react";
import { ScreenGate } from "../../app-state/screen-gate";
import { useBridge } from "../../bridge/use-bridge";
import { AppShell } from "../../components/app-shell";
import { Button } from "../../components/button";
import styles from "../../components/import-steps.module.css";
import { ProblemText } from "../../components/problem-text";
import padStyles from "../../features/transcripts/signature-pad.module.css";
import { SignaturePad } from "../../features/transcripts/signature-pad";
import { turnImage } from "../../features/transcripts/turn-image";
import { messageFor } from "../../messages/failure-messages";

// the hod's signature for signed transcripts: drawn here or chosen from an
// image, kept encrypted. changing it doesn't change transcripts already signed.
function SignatureContent() {
  const bridge = useBridge();
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [chosen, setChosen] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [padKey, setPadKey] = useState(0);
  const [isFromPhoto, setIsFromPhoto] = useState(false);

  useEffect(() => {
    void bridge.signature.get().then((result) => {
      if (result.ok) setSaved(result.value.dataUrl);
      else setProblem(messageFor(result.reason));
    });
  }, [bridge]);

  const chooseImage = async () => {
    setProblem(null);
    const result = await bridge.signature.choose();
    if (!result.ok) setProblem(messageFor(result.reason));
    else if (result.value) {
      setChosen(result.value.dataUrl);
      setIsFromPhoto(true);
      setPadKey(padKey + 1);
    }
  };

  const save = async () => {
    if (!chosen) return;
    setIsSaving(true);
    setProblem(null);
    const result = await bridge.signature.save(chosen);
    setIsSaving(false);
    if (!result.ok) {
      setProblem(messageFor(result.reason));
      return;
    }
    setSaved(chosen);
    setChosen(null);
    setPadKey(padKey + 1);
    setNote("Saved. Transcripts you sign from now on use this signature.");
  };

  return (
    <section>
      <h1>Your signature</h1>
      {saved === undefined && !problem && <p className="muted">Reading your signature</p>}
      {saved === null && <p>You haven't added a signature yet. You need one to sign transcripts.</p>}
      {saved && (
        <>
          <p>Your signature now:</p>
          <img src={saved} alt="Your saved signature" className={padStyles.preview} />
        </>
      )}
      <h2>{saved ? "Change it" : "Add it"}</h2>
      <p>
        Sign in the box, or choose a photo or scan of your signature on plain paper. The paper is taken out on this computer, so only the ink goes on
        transcripts, on the signature line.
      </p>
      <div className={styles.step}>
        <SignaturePad
          key={padKey}
          onChange={(drawn) => {
            setChosen(drawn);
            setIsFromPhoto(false);
          }}
        />
        <div>
          <Button onClick={() => void chooseImage()}>Choose a photo</Button>
        </div>
        {chosen && (
          <>
            <p>{isFromPhoto ? "The paper was taken out. Check it looks right; this will be saved:" : "This will be saved:"}</p>
            <img src={chosen} alt="The signature to save" className={padStyles.preview} />
            {isFromPhoto && (
              <div>
                <Button kind="quiet" onClick={() => void turnImage(chosen).then(setChosen)}>
                  Turn it
                </Button>
              </div>
            )}
          </>
        )}
        <ProblemText message={problem} />
        <div>
          <Button kind="main" disabled={!chosen} isBusy={isSaving} busyText="Saving" onClick={() => void save()}>
            Save signature
          </Button>
        </div>
        {note && <p role="status">{note}</p>}
      </div>
    </section>
  );
}

export default function SignaturePage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>{state.account.role === "hod" ? <SignatureContent /> : <p>Only the HOD can see this page.</p>}</AppShell>
      )}
    </ScreenGate>
  );
}
