import { app } from "electron";

// where the api lives. SENTPORTAL_API_URL set when building the app is
// baked into it; set when running, it wins (handy in development). with
// neither, it is the api running on this computer.
export function apiAddress(): string {
  const address = process.env.SENTPORTAL_API_URL || process.env.SENTPORTAL_BUILT_API_URL || "http://localhost:8787";
  return address.replace(/\/+$/, "");
}

// true while running from source with `pnpm dev`
export function isDevelopment(): boolean {
  return !app.isPackaged;
}

// the next.js dev server that serves the screens during development
export const screensDevAddress = "http://localhost:3123";

export { linkScheme } from "./link-to-screen-path";
