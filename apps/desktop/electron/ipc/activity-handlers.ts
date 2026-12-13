import { fail, succeed } from "@sentportal/shared";
import type { ActivityView } from "../bridge/bridge-types";
import { activityLabels, detailLabels } from "../activity/activity-labels";
import { callApi } from "../main/call-api";
import { loadCourses } from "../records/load-courses";
import { handleBridgeCall } from "./handle-bridge-call";
import { loadOverview } from "./load-classes-overview";

const isTimeOrNothing = (value: unknown): value is string | null =>
  value === null || (typeof value === "string" && value.length <= 40 && !Number.isNaN(Date.parse(value)));

// the activity log, for the hod. ids in the details are turned into names
// the hod knows: classes by entry session, courses by code, people and
// computers by name.
export function registerActivityHandlers(): void {
  handleBridgeCall("activity.list", async (filter: unknown) => {
    if (typeof filter !== "object" || filter === null) return fail("invalid-request");
    const { accountId, since, until } = filter as Record<string, unknown>;
    if (!(accountId === null || typeof accountId === "string") || !isTimeOrNothing(since) || !isTimeOrNothing(until)) return fail("invalid-request");

    const reply = await callApi("listActivity", {
      accountId,
      since: since === null ? null : new Date(since).toISOString(),
      until: until === null ? null : new Date(until).toISOString(),
    });
    if (!reply.ok) return reply;
    const [overview, courses, devices] = await Promise.all([loadOverview(), loadCourses(), callApi("listDevices", {})]);

    const names = new Map<string, string>(reply.value.people.map((person) => [person.accountId, person.name]));
    if (overview.ok) overview.value.classes.forEach((row) => names.set(row.id, row.entrySession ? `Class of ${row.entrySession}` : "A class"));
    if (courses.ok) courses.value.forEach((course) => names.set(course.courseId, course.details.code));
    if (devices.ok) devices.value.devices.forEach((device) => names.set(device.id, device.name));

    const view: ActivityView = {
      people: reply.value.people,
      entries: reply.value.entries.map((entry) => ({
        id: entry.id,
        happenedAt: entry.happenedAt,
        who: entry.accountName ?? "Someone not logged in",
        computer: entry.deviceName ?? "",
        action: activityLabels[entry.action] ?? entry.action,
        details: Object.entries(entry.details ?? {}).map(([key, value]) => ({
          label: detailLabels[key] ?? key,
          // an id we can't name, like a removed class, is shown as it is
          value: names.get(value) ?? value,
        })),
      })),
    };
    return succeed(view);
  });
}
