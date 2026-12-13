import { fail } from "@sentportal/shared";
import { changeDepartmentKey, keyChangeIsUnderWay } from "../key-change/change-department-key";
import { handleBridgeCall } from "./handle-bridge-call";

// changing the department key, for the hod. one change at a time.
let isRunning = false;

export function registerKeyChangeHandlers(): void {
  handleBridgeCall("keyChange.isUnderWay", async () => keyChangeIsUnderWay());

  handleBridgeCall("keyChange.run", async () => {
    if (isRunning) return fail("already-changing");
    isRunning = true;
    try {
      return await changeDepartmentKey();
    } finally {
      isRunning = false;
    }
  });
}
