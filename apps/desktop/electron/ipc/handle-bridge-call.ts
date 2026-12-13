import { fail } from "@sentportal/shared";
import { ipcMain } from "electron";
import type { BridgeChannel, BridgeResult } from "../bridge/bridge-types";

// registers the main process side of one bridge call.
// if anything unexpected is thrown, the screens get a plain failure instead
// of electron's raw error text, and the details go to the log.
export function handleBridgeCall<Args extends unknown[], Value>(
  channel: BridgeChannel,
  handler: (...args: Args) => Promise<BridgeResult<Value>>,
): void {
  ipcMain.handle(channel, async (_event, ...args: unknown[]) => {
    try {
      return await handler(...(args as Args));
    } catch (error) {
      console.error(`${channel} failed:`, error);
      return fail("app-error");
    }
  });
}

// checks a value from the screens is a string before using it.
// the screens are our own code, but the bridge is a boundary, so we check anyway.
export function isText(value: unknown, maxLength = 500): value is string {
  return typeof value === "string" && value.length <= maxLength;
}
