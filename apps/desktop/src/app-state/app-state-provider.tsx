"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { AppState } from "../../electron/bridge/bridge-types";
import { useBridge } from "../bridge/use-bridge";
import { messageFor } from "../messages/failure-messages";

type AppStateValue = {
  // null while the first check is still running
  readonly state: AppState | null;
  // a message if the last check failed
  readonly problem: string | null;
  // asks the main process again, e.g. after logging in or being approved
  refresh(): Promise<AppState | null>;
  // sets the state directly when a bridge call already returned it
  setState(next: AppState): void;
};

const AppStateContext = createContext<AppStateValue | null>(null);

// holds where the app is (logged out, waiting, ready...) for every page
export function AppStateProvider({ children }: { readonly children: ReactNode }) {
  const bridge = useBridge();
  const [state, setState] = useState<AppState | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const result = await bridge.session.currentState();
    if (result.ok) {
      setState(result.value);
      setProblem(null);
      return result.value;
    }
    setProblem(messageFor(result.reason));
    return null;
  }, [bridge]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return <AppStateContext.Provider value={{ state, problem, refresh, setState }}>{children}</AppStateContext.Provider>;
}

// reads the app state from any page
export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext);
  if (!value) {
    throw new Error("useAppState must be used inside AppStateProvider");
  }
  return value;
}
