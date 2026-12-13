import { workOutAppState } from "../main/work-out-app-state";
import { handleBridgeCall } from "./handle-bridge-call";

// where the app is: logged out, waiting for approval, needs setup, or ready
export function registerSessionHandlers(): void {
  handleBridgeCall("session.currentState", () => workOutAppState());
}
