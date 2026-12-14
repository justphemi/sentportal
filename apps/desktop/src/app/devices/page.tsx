"use client";

import { ScreenGate } from "../../app-state/screen-gate";
import { AppShell } from "../../components/app-shell";
import { ProblemText } from "../../components/problem-text";
import { DecidedDevicesTable } from "../../features/devices/decided-devices-table";
import { KeyChangeSection } from "../../features/devices/key-change-section";
import { useDeviceList } from "../../features/devices/use-device-list";
import { WaitingDevicesTable } from "../../features/devices/waiting-devices-table";

// the hod's list of computers: waiting ones first, then everything else
function DevicesContent({ thisDeviceId }: { readonly thisDeviceId: string }) {
  const { devices, problem, busyDeviceId, act } = useDeviceList();
  const waiting = devices?.filter((device) => device.status === "waiting") ?? [];
  const decided = devices?.filter((device) => device.status !== "waiting") ?? [];

  return (
    <>
      <h1>Computers</h1>
      <ProblemText message={problem} />
      <section>
        <h2>Waiting for approval</h2>
        {devices && <WaitingDevicesTable devices={waiting} busyDeviceId={busyDeviceId} onAct={act} />}
      </section>
      <section>
        <h2>All computers</h2>
        {devices && (
          <DecidedDevicesTable devices={decided} thisDeviceId={thisDeviceId} busyDeviceId={busyDeviceId} onAct={act} />
        )}
      </section>
      <KeyChangeSection />
    </>
  );
}

export default function DevicesPage() {
  return (
    <ScreenGate allow="ready">
      {(state) => (
        <AppShell account={state.account}>
          {state.account.role === "hod" ? <DevicesContent thisDeviceId={state.deviceId} /> : <p>Only the HOD can see this.</p>}
        </AppShell>
      )}
    </ScreenGate>
  );
}
