"use client";

import { useState } from "react";
import { Button } from "./button";

// a button for actions that are hard to undo (reject, revoke).
// the first click asks "sure?", the second does it.
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  isBusy = false,
}: {
  readonly label: string;
  readonly confirmLabel: string;
  readonly onConfirm: () => void;
  readonly isBusy?: boolean;
}) {
  const [isAsking, setIsAsking] = useState(false);

  if (!isAsking) {
    return (
      <Button onClick={() => setIsAsking(true)} isBusy={isBusy}>
        {label}
      </Button>
    );
  }
  return (
    <span style={{ display: "inline-flex", gap: "var(--space-2)" }}>
      <Button
        onClick={() => {
          setIsAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button kind="quiet" onClick={() => setIsAsking(false)}>
        Cancel
      </Button>
    </span>
  );
}
