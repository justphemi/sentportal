import { app, type BrowserWindow } from "electron";
import { openLinkChannel } from "../bridge/bridge-types";
import { linkScheme } from "./app-config";
import { linkToScreenPath } from "./link-to-screen-path";

// sentportal:// links (for example in the hod's "transcript waiting for
// signature" email) open this app on the right screen.
//
// on macos the link arrives as an "open-url" event. on windows a second copy
// of the app is started with the link in its arguments; we keep one copy
// running and pass the link to it.

let currentWindow: BrowserWindow | null = null;
// a link that arrived before the window was ready
let waitingLink: string | null = null;

// sends a link to the screens, or keeps it until the window exists
function openLink(link: string): void {
  const path = linkToScreenPath(link);
  if (!path) {
    return;
  }
  if (currentWindow) {
    currentWindow.webContents.send(openLinkChannel, path);
    if (currentWindow.isMinimized()) currentWindow.restore();
    currentWindow.focus();
  } else {
    waitingLink = link;
  }
}

// registers sentportal:// with the operating system and listens for links.
// returns false if another copy of the app is already running (this copy should quit).
export function listenForLinks(): boolean {
  if (process.defaultApp && process.argv[1]) {
    // when run from source, electron needs the script path to relaunch with the link
    app.setAsDefaultProtocolClient(linkScheme, process.execPath, [process.argv[1]]);
  } else {
    app.setAsDefaultProtocolClient(linkScheme);
  }

  if (!app.requestSingleInstanceLock()) {
    return false;
  }

  app.on("second-instance", (_event, argv) => {
    const link = argv.find((argument) => argument.startsWith(`${linkScheme}://`));
    if (link) openLink(link);
    else currentWindow?.focus();
  });

  app.on("open-url", (event, link) => {
    event.preventDefault();
    openLink(link);
  });

  // windows: the very first launch from a link has it in this process's arguments
  const launchLink = process.argv.find((argument) => argument.startsWith(`${linkScheme}://`));
  if (launchLink) {
    waitingLink = launchLink;
  }
  return true;
}

// called once the window has loaded, so a waiting link can be delivered
export function linksCanNowOpenIn(window: BrowserWindow): void {
  currentWindow = window;
  window.on("closed", () => {
    currentWindow = null;
  });
  if (waitingLink) {
    const link = waitingLink;
    waitingLink = null;
    window.webContents.once("did-finish-load", () => openLink(link));
  }
}
