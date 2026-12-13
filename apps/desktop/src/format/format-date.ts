// shows a date and time the way people in the department write it,
// e.g. "13 Dec 2026, 14:05". an empty value shows as a dash.
export function formatDateTime(isoDate: string | null): string {
  if (!isoDate) {
    return "-";
  }
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
