"use client";

import type { DeviceListItem } from "@sentportal/shared";
import { useCallback, useEffect, useState } from "react";
import type { BridgeResult } from "../../../electron/bridge/bridge-types";
import { useBridge } from "../../bridge/use-bridge";
import { messageFor } from "../../messages/failure-messages";

export type DeviceAction = "approve" | "reject" | "revoke";

// loads the hod's device list and runs approve / reject / revoke on it.
// the list is reloaded after every action, so it always shows the server's view.
export function useDeviceList() {
  const bridge = useBridge();
  const [devices, setDevices] = useState<readonly DeviceListItem[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // which device an action is running on right now, so only its buttons show as busy
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const result = await bridge.devices.list();
    if (result.ok) {
      setDevices(result.value);
      setProblem(null);
    } else {
      setProblem(messageFor(result.reason));
    }
  }, [bridge]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const act = async (action: DeviceAction, deviceId: string) => {
    const calls: Record<DeviceAction, (id: string) => Promise<BridgeResult<true>>> = {
      approve: bridge.devices.approve,
      reject: bridge.devices.reject,
      revoke: bridge.devices.revoke,
    };
    setBusyDeviceId(deviceId);
    const result = await calls[action](deviceId);
    setBusyDeviceId(null);
    if (!result.ok) {
      setProblem(messageFor(result.reason));
    }
    await reload();
  };

  return { devices, problem, busyDeviceId, act, reload };
}
