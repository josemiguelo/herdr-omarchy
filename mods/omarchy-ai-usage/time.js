export const H = 3600e3, DAY = 24 * H;

export function pace(w) {
  const end = Date.parse(w.resets_at);
  if (!end || !w.span) return null;
  return Math.min(1, Math.max(0, 1 - (end - Date.now()) / w.span));
}

// 12-hour time: "2:05 PM", "12:00 AM".
export function clock(ms) {
  const d = new Date(ms), h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// What's left until a window resets, as Omarchy's agents panel says it: "3d 4h", "2h 30m", "12m", "now".
export function timeLeft(w) {
  const end = Date.parse(w.resets_at);
  if (!end) return "";
  const left = end - Date.now();
  if (left <= 0) return "now";
  const minutes = Math.floor(left / 60e3), hours = Math.floor(minutes / 60), days = Math.floor(hours / 24);
  if (days) return `${days}d ${hours % 24}h`;
  if (hours) return `${hours}h ${minutes % 60}m`;
  return `${Math.max(1, minutes)}m`;
}

// In full: "resets in 2h 30m, at 4:50 PM", "resets in 3d 4h, Sunday at 12:00 PM", "resets in 9d 2h, Jan 1".
export function resets(w) {
  // The API reports resets a fraction of a second before the hour.
  const end = Math.round(Date.parse(w.resets_at) / 60e3) * 60e3;
  if (!end) return "";
  const left = timeLeft(w);
  if (left === "now") return "resets now";
  if (end - Date.now() < DAY) return `resets in ${left}, at ${clock(end)}`;
  // Copilot gives a bare UTC date ("2026-12-01"): read it in UTC, or it lands on the day before.
  if (w.monthly) return `resets in ${left}, ${new Date(end).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })}`;
  return `resets in ${left}, ${DAYS[new Date(end).getDay()]} at ${clock(end)}`;
}

// The points of a pie's slice, clockwise from the top, in % of its box: its center, then its arc
// in steps small enough to look round.
export function wedge(share) {
  const steps = Math.max(2, Math.ceil(share * 48));
  const round = n => Math.round(n * 100) / 100;
  return [[50, 50], ...Array.from({ length: steps + 1 }, (_, i) => {
    const a = 2 * Math.PI * share * (i / steps);
    return [round(50 + 50 * Math.sin(a)), round(50 - 50 * Math.cos(a))];
  })];
}
