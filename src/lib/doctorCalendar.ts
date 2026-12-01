/** Shared types and date helpers for the doctor month calendar. */

export type CalendarSlot = { time: string; duration: number; location: string; booked: boolean };

export type CalendarBooking = {
  id?: string;
  time: string;
  kind: "daily" | "special";
  status: "booked" | "completed" | "cancelled";
  patient?: string;
  reason?: string;
};

export type CalendarDay = { slots: CalendarSlot[]; bookings: CalendarBooking[]; leave: string | null };

/** Today in India as YYYY-MM-DD. */
export function todayIst(now = Date.now()) {
  return new Date(now + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Adds whole months to a YYYY-MM month. */
export function addMonths(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** Months the calendar may show: the last 3 months, this month and the next. */
export function calendarWindow(now = Date.now()) {
  const current = todayIst(now).slice(0, 7);
  return { first: addMonths(current, -3), current, last: addMonths(current, 1) };
}

/** Every date (YYYY-MM-DD) in a YYYY-MM month. */
export function monthDays(month: string) {
  const [y, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

/** Weekday of a date, Monday = 0 ... Sunday = 6. */
export function mondayIndex(date: string) {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}
