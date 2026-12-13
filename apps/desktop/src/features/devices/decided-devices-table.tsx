"use client";

import type { DeviceListItem, DeviceStatus } from "@sentportal/shared";
import { ConfirmButton } from "../../components/confirm-button";
import styles from "../../components/data-table.module.css";
import { formatDateTime } from "../../format/format-date";
import { roleLabel } from "./role-label";
import type { DeviceAction } from "./use-device-list";

const statusLabels: Record<DeviceStatus, string> = {
  waiting: "Waiting",
  approved: "Approved",
  rejected: "Rejected",
  revoked: "Revoked",
};

// every computer the hod has already decided on. approved ones can be revoked,
// except the one the hod is using right now.
export function DecidedDevicesTable({
  devices,
  thisDeviceId,
  busyDeviceId,
  onAct,
}: {
  readonly devices: readonly DeviceListItem[];
  readonly thisDeviceId: string;
  readonly busyDeviceId: string | null;
  readonly onAct: (action: DeviceAction, deviceId: string) => void;
}) {
  if (devices.length === 0) {
    return <p className={styles.empty}>No computers yet.</p>;
  }

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Person</th>
            <th>Role</th>
            <th>Computer</th>
            <th>Status</th>
            <th>Decided</th>
            <th>Last used</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {devices.map((device) => (
            <tr key={device.id}>
              <td>
                {device.accountName}
                <div className={styles.muted}>{device.accountEmail}</div>
              </td>
              <td>{roleLabel(device.accountRole)}</td>
              <td>
                {device.name}
                <div className={styles.muted}>{device.platform}</div>
              </td>
              <td>{statusLabels[device.status]}</td>
              <td>{formatDateTime(device.decidedAt)}</td>
              <td>{formatDateTime(device.lastSeenAt)}</td>
              <td>
                <div className={styles.actions}>
                  {device.id === thisDeviceId ? (
                    <span className={styles.muted}>This computer</span>
                  ) : (
                    device.status === "approved" && (
                      <ConfirmButton
                        label="Revoke"
                        confirmLabel="Yes, revoke"
                        isBusy={busyDeviceId === device.id}
                        onConfirm={() => onAct("revoke", device.id)}
                      />
                    )
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
