import type { AppState } from "../../electron/bridge/bridge-types";

// the page that belongs to each app state
export function pathForState(state: AppState): string {
  switch (state.screen) {
    case "logged-out":
      return "/login/";
    case "needs-setup":
      return "/setup/";
    case "waiting":
      return "/waiting/";
    case "offline":
      return "/offline/";
    case "ready":
      return "/home/";
  }
}
