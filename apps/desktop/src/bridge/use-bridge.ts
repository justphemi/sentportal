import type { SentportalBridge } from "../../electron/bridge/bridge-types";

// the preload script puts the bridge on window.sentportal
declare global {
  interface Window {
    readonly sentportal?: SentportalBridge;
  }
}

// gives the screens the bridge. the screens only work inside the desktop
// app; opened in a normal browser there is no bridge, and we say so clearly.
export function useBridge(): SentportalBridge {
  if (typeof window === "undefined" || !window.sentportal) {
    throw new Error("SENTPORTAL screens only work inside the desktop app");
  }
  return window.sentportal;
}
