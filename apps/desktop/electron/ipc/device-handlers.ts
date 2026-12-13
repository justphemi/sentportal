import { isValidDevicePublicKey, shareDepartmentKey } from "@sentportal/crypto";
import { fail, succeed } from "@sentportal/shared";
import { callApi } from "../main/call-api";
import { heldDepartmentKey } from "../main/department-key-holder";
import { handleBridgeCall, isText } from "./handle-bridge-call";

// the hod's device list: approve, reject, revoke
export function registerDeviceHandlers(): void {
  handleBridgeCall("devices.list", async () => {
    const reply = await callApi("listDevices", {});
    return reply.ok ? succeed(reply.value.devices) : reply;
  });

  // approving seals the department key for the waiting device's public key,
  // here on the hod's computer, so only that device can open it
  handleBridgeCall("devices.approve", async (deviceId: unknown) => {
    if (!isText(deviceId, 100)) {
      return fail("device-not-found");
    }
    const unlocked = heldDepartmentKey();
    if (!unlocked) {
      return fail("not-unlocked");
    }

    // fetch the list fresh, so we seal for the public key the server has right now
    const list = await callApi("listDevices", {});
    if (!list.ok) {
      return list;
    }
    const device = list.value.devices.find((candidate) => candidate.id === deviceId);
    if (!device) {
      return fail("device-not-found");
    }
    if (!isValidDevicePublicKey(device.publicKey)) {
      return fail("invalid-device-key");
    }

    const reply = await callApi("approveDevice", {
      deviceId,
      sharedDepartmentKey: shareDepartmentKey(unlocked.departmentKey, device.publicKey),
    });
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("devices.reject", async (deviceId: unknown) => {
    if (!isText(deviceId, 100)) {
      return fail("device-not-found");
    }
    const reply = await callApi("rejectDevice", { deviceId });
    return reply.ok ? succeed(true) : reply;
  });

  handleBridgeCall("devices.revoke", async (deviceId: unknown) => {
    if (!isText(deviceId, 100)) {
      return fail("device-not-found");
    }
    const reply = await callApi("revokeDevice", { deviceId });
    return reply.ok ? succeed(true) : reply;
  });
}
