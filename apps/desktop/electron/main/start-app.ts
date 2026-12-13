import { prepareCrypto } from "@sentportal/crypto";
import { app, BrowserWindow, Menu } from "electron";
import { join } from "node:path";
import { registerAdvisorHandlers } from "../ipc/advisor-handlers";
import { registerClassHandlers } from "../ipc/class-handlers";
import { registerClassListHandlers } from "../ipc/class-list-handlers";
import { registerResultHandlers } from "../ipc/result-handlers";
import { registerRecordHandlers } from "../ipc/record-handlers";
import { registerHistoryHandlers } from "../ipc/history-handlers";
import { registerCourseHandlers } from "../ipc/course-handlers";
import { registerActivityHandlers } from "../ipc/activity-handlers";
import { registerTranscriptHandlers } from "../ipc/transcript-handlers";
import { registerSignatureHandlers } from "../ipc/signature-handlers";
import { registerKeyChangeHandlers } from "../ipc/key-change-handlers";
import { registerDeviceHandlers } from "../ipc/device-handlers";
import { registerLoginHandlers } from "../ipc/login-handlers";
import { registerSessionHandlers } from "../ipc/session-handlers";
import { registerSetupHandlers } from "../ipc/setup-handlers";
import { isDevelopment } from "./app-config";
import { whenKeyChanged } from "./call-api";
import { workOutAppState } from "./work-out-app-state";
import { createMainWindow } from "./create-main-window";
import { startHeartbeat, stopHeartbeat } from "./heartbeat";
import { linksCanNowOpenIn, listenForLinks } from "./open-links";
import { declareScreensScheme, serveBuiltScreens } from "./serve-screens";

// the app starts here. the order matters:
//   1. make sure only one copy runs, and listen for sentportal:// links
//   2. declare the app:// scheme (must happen before electron is ready)
//   3. once ready: load crypto, wire up the bridge, serve the screens, open the window

// development only: SENTPORTAL_PROFILE=advisor runs a second, separate
// "computer" with its own device key and session, to test approval locally
const developmentProfile = process.env.SENTPORTAL_PROFILE;
if (isDevelopment() && developmentProfile && /^[a-z0-9-]+$/.test(developmentProfile)) {
  app.setPath("userData", join(app.getPath("appData"), `sentportal-${developmentProfile}`));
}

if (!listenForLinks()) {
  // another copy is already open; it has been handed our link, if any
  app.quit();
} else {
  declareScreensScheme();

  app.whenReady().then(async () => {
    await prepareCrypto();

    registerLoginHandlers();
    registerSessionHandlers();
    registerSetupHandlers();
    registerDeviceHandlers();
    registerAdvisorHandlers();
    registerClassHandlers();
    registerClassListHandlers();
    registerResultHandlers();
    registerRecordHandlers();
    registerHistoryHandlers();
    registerCourseHandlers();
    registerActivityHandlers();
    registerTranscriptHandlers();
    registerSignatureHandlers();
    registerKeyChangeHandlers();
    // another device changed the key: open the new one straight away
    whenKeyChanged(() => void workOutAppState());

    if (!isDevelopment()) {
      serveBuiltScreens(join(__dirname, "..", "out"));
      // no default menu in the installed app; it only offers developer tools
      Menu.setApplicationMenu(null);
    }

    linksCanNowOpenIn(createMainWindow());
    startHeartbeat();

    // macos: clicking the dock icon with no window open opens one again
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        linksCanNowOpenIn(createMainWindow());
      }
    });
  });

  app.on("window-all-closed", () => {
    stopHeartbeat();
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}
