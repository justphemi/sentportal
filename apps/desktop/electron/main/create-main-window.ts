import { BrowserWindow, shell } from "electron";
import { join } from "node:path";
import { isDevelopment, screensDevAddress } from "./app-config";
import { screensAddress } from "./serve-screens";

// where the screens come from: the dev server while developing, the built
// files in the installed app
export function screensStartAddress(): string {
  return isDevelopment() ? `${screensDevAddress}/` : `${screensAddress}/`;
}

// opens the app's one window, locked down: the screens can't run node,
// can't open other sites, and only reach electron through the bridge
export function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 720,
    minHeight: 520,
    title: "SENTPORTAL",
    backgroundColor: "#FFFFFF",
    show: false,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // links to the web open in the normal browser, never inside the app
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  // the window may only ever show our own screens
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(screensStartAddress())) {
      event.preventDefault();
    }
  });

  window.once("ready-to-show", () => window.show());
  void window.loadURL(screensStartAddress());
  return window;
}
