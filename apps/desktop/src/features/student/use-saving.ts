"use client";

import { useState } from "react";
import { messageFor } from "../../messages/failure-messages";

// runs one save from a form: busy while it runs, the problem if it fails,
// and onSaved when it worked
export function useSaving(onSaved: () => void) {
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async (call: () => Promise<{ ok: true } | { ok: false; reason: string }>) => {
    setIsSaving(true);
    setProblem(null);
    const result = await call();
    setIsSaving(false);
    if (result.ok) {
      onSaved();
    } else {
      // the form still holds what was typed, so "the page now shows what
      // is saved" would be wrong here
      setProblem(
        result.reason === "changed-elsewhere" || result.reason === "results-already-saved"
          ? "Someone changed this on another computer in the meantime. Cancel to see what is saved now, then make your change again."
          : messageFor(result.reason),
      );
    }
  };

  return { isSaving, problem, save };
}
