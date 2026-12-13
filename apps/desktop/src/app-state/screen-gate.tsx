"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { AppState } from "../../electron/bridge/bridge-types";
import { useAppState } from "./app-state-provider";
import { pathForState } from "./screen-paths";

type Screen = AppState["screen"];

// shows a page only when the app is in the right state for it.
// otherwise it sends the app to the page that does match: a logged out
// person opening /devices/ lands on /login/, and so on.
export function ScreenGate<Allowed extends Screen>({
  allow,
  children,
}: {
  readonly allow: Allowed;
  readonly children: (state: Extract<AppState, { screen: Allowed }>) => ReactNode;
}) {
  const { state, problem } = useAppState();
  const router = useRouter();
  const isAllowed = state?.screen === allow;

  useEffect(() => {
    if (state && !isAllowed) {
      router.replace(pathForState(state));
    }
  }, [state, isAllowed, router]);

  if (problem && !state) {
    return <p role="alert">{problem}</p>;
  }
  if (!state || !isAllowed) {
    return null;
  }
  return <>{children(state as Extract<AppState, { screen: Allowed }>)}</>;
}
