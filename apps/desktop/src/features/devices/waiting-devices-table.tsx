"use client";

import type { DeviceListItem } from "@sentportal/shared";
import { Button } from "../../components/button";
import { ConfirmButton } from "../../components/confirm-button";
import styles from "../../components/data-table.module.css";
import { formatDateTime } from "../../format/format-date";
import { roleLabel } from "./role-label";
import type { DeviceAction } from "./use-device-list";

// computers asking for access. the hod approves or rejects each one.
export function WaitingDevicesTable({
  devices,
  busyDeviceId,
  onAct,
}: {
  readonly devices: readonly DeviceListItem[];
  readonly busyDeviceId: string | null;
  readonly onAct: (action: DeviceAction, deviceId: string) => void;
}) {
  if (devices.length === 0) {
    return <p className={styles.empty}>No computers are waiting.</p>;
  }

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Person</th>
            <th>Email</th>
            <th>Role</th>
            <th>Computer</th>
            <th>Asked</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {devices.map((device) => (
            <tr key={device.id}>
              <td>{device.accountName}</td>
              <td>{device.accountEmail}</td>
              <td>{roleLabel(device.accountRole)}</td>
              <td>
                {device.name}
                <div className={styles.muted}>{device.platform}</div>
              </td>
              <td>{formatDateTime(device.requestedAt)}</td>
              <td>
                <div className={styles.actions}>
                  <Button kind="main" isBusy={busyDeviceId === device.id} busyText="Approving" onClick={() => onAct("approve", device.id)}>
                    Approve
                  </Button>
                  <ConfirmButton label="Reject" confirmLabel="Yes, reject" onConfirm={() => onAct("reject", device.id)} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
