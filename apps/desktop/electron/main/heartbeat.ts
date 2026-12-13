import { callApi } from "./call-api";
import { readSessionToken } from "./saved-session";

// tells the server "still here" once a minute while the app is open and
// someone is logged in. that is how the activity log knows how long each
// visit lasted, even if the app is closed without logging out.

const everyMinute = 60_000;
let timer: NodeJS.Timeout | null = null;

// starts the heartbeat. safe to call more than once.
export function startHeartbeat(): void {
  if (timer) {
    return;
  }
  timer = setInterval(() => {
    void sendHeartbeat();
  }, everyMinute);
}

// stops it, e.g. when the app closes
export function stopHeartbeat(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

// one heartbeat. failures are ignored: being offline for a minute is normal.
async function sendHeartbeat(): Promise<void> {
  if (await readSessionToken()) {
    await callApi("stillHere", {});
  }
}
