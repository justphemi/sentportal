"use client";

import type { AdvisorListItem } from "@sentportal/shared";
import { useCallback, useEffect, useState } from "react";
import type { BridgeResult, ClassesOverview } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

// loads what the hod's admin pages show, the classes and the advisors,
// and runs changes on them. everything is reloaded after each change, so
// the screen always shows what is saved, even if a change failed.
export function useDepartmentAdmin() {
  const bridge = useBridge();
  const [overview, setOverview] = useState<ClassesOverview | null>(null);
  const [advisors, setAdvisors] = useState<readonly AdvisorListItem[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // which change is running right now, e.g. "remove:<id>", so only its button shows as busy
  const [busyWith, setBusyWith] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [classes, advisorList] = await Promise.all([bridge.classes.overview(), bridge.advisors.list()]);
    if (classes.ok) setOverview(classes.value);
    if (advisorList.ok) setAdvisors(advisorList.value);
    const failure = !classes.ok ? classes.reason : !advisorList.ok ? advisorList.reason : null;
    setProblem(failure ? messageFor(failure) : null);
  }, [bridge]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // runs one change. returns true if it worked, so forms know to clear.
  const run = async (label: string, change: () => Promise<BridgeResult<true>>): Promise<boolean> => {
    setBusyWith(label);
    const result = await change();
    await reload();
    setBusyWith(null);
    // shown after the reload, so the reload doesn't wipe the message
    if (!result.ok) {
      setProblem(messageFor(result.reason));
    }
    return result.ok;
  };

  return { bridge, overview, advisors, problem, busyWith, run };
}

export type DepartmentAdmin = ReturnType<typeof useDepartmentAdmin>;
