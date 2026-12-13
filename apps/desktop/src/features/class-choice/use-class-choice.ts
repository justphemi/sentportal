"use client";

import type { Role } from "@sentportal/shared";
import { useEffect, useState } from "react";
import type { ClassRow } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// which class a page is showing. an advisor sees their own
// class (the server only returns that one); the hod picks from all of them.
export function useClassChoice(role: Role) {
  const bridge = useBridge();
  const [classes, setClasses] = useState<readonly ClassRow[] | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    void bridge.classes.overview().then((result) => {
      if (!result.ok) {
        setProblem(messageFor(result.reason));
        return;
      }
      setClasses(result.value.classes);
      // start on the first class still studying, newest first
      const first = result.value.classes.find((row) => row.standing?.kind === "level") ?? result.value.classes[0];
      setChosenId(first?.id ?? null);
    });
  }, [bridge, role]);

  const chosen = classes?.find((row) => row.id === chosenId) ?? null;
  return { classes, chosen, setChosenId, problem };
}
