"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addMonths,
  calendarWindow,
  mondayIndex,
  monthDays,
  monthLabel,
  todayIst,
  type CalendarDay,
} from "@/lib/doctorCalendar";

type CalendarResponse = {
  month: string;
  full: boolean;
  window: { first: string; current: string; last: string };
  days: Record<string, CalendarDay>;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const STATUS_STYLE: Record<string, string> = {
  booked: "bg-blue-100 text-blue-800",
  completed: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-gray-100 text-gray-500 line-through",
};

/**
 * Month view of a doctor's schedule for the last 3 months, this month and next.
 * Each day shows how many visits and free slots it had; clicking a day lists
 * that day's timetable. Patient names appear only when the API includes them.
 */
export default function MonthCalendar({ doctorId }: { doctorId: string }) {
  const [range] = useState(() => calendarWindow());
  const [month, setMonth] = useState(range.current);
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const today = todayIst();

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/doctors/${doctorId}/calendar?month=${month}`)
      .then(async (res) => {
        const body = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(body.error || "Could not load the calendar.");
          return;
        }
        setError("");
        setData(body);
      })
      .catch(() => !cancelled && setError("Could not load the calendar."));
    return () => {
      cancelled = true;
    };
  }, [doctorId, month]);

  const loaded = data?.month === month ? data : null;
  const dates = useMemo(() => monthDays(month), [month]);
  const blanks = mondayIndex(dates[0]);

  const totals = useMemo(() => {
    const t = { visits: 0, completed: 0, cancelled: 0, upcoming: 0, free: 0 };
    if (!loaded) return t;
    for (const [date, day] of Object.entries(loaded.days)) {
      for (const b of day.bookings) {
        if (b.status === "completed") t.completed++;
        if (b.status === "cancelled") t.cancelled++;
        if (b.status === "booked") t.upcoming++;
        if (b.status !== "cancelled") t.visits++;
      }
      if (date >= today) t.free += day.slots.filter((s) => !s.booked).length;
    }
    return t;
  }, [loaded, today]);

  const day = selected && loaded ? loaded.days[selected] : null;

  const go = (delta: number) => {
    setSelected(null);
    setMonth((m) => addMonths(m, delta));
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={month <= range.first}
            className="rounded-lg border p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-30"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="min-w-40 text-center text-lg font-semibold text-gray-900">{monthLabel(month)}</p>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={month >= range.last}
            className="rounded-lg border p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-30"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">{totals.completed} completed</span>
          <span className="rounded-full bg-blue-100 px-3 py-1 text-blue-800">{totals.upcoming} upcoming</span>
          <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-600">{totals.cancelled} cancelled</span>
          {totals.free ? (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">{totals.free} free slots ahead</span>
          ) : null}
        </div>
      </div>

      <p className="mb-2 text-[11px] text-gray-400 sm:hidden">✓ visits · ○ free slots</p>
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-gray-500">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className={`grid grid-cols-7 gap-1 ${loaded ? "" : "animate-pulse opacity-60"}`}>
        {Array.from({ length: blanks }, (_, i) => (
          <div key={`b${i}`} />
        ))}
        {dates.map((date) => {
          const info = loaded?.days[date];
          const visits = info?.bookings.filter((b) => b.status !== "cancelled").length ?? 0;
          const free = info?.slots.filter((s) => !s.booked).length ?? 0;
          const isToday = date === today;
          const isSelected = date === selected;
          return (
            <button
              type="button"
              key={date}
              onClick={() => setSelected(isSelected ? null : date)}
              className={`flex min-h-16 flex-col items-start rounded-lg border p-1.5 text-left text-[11px] transition sm:min-h-20 sm:p-2 ${
                isSelected ? "border-gray-900 ring-1 ring-gray-900" : "border-gray-200 hover:border-gray-400"
              } ${info?.leave ? "bg-rose-50" : date < today ? "bg-gray-50" : "bg-white"}`}
            >
              <span
                className={`mb-1 text-xs font-semibold ${
                  isToday ? "rounded-full bg-cyan-600 px-1.5 text-white" : "text-gray-700"
                }`}
              >
                {Number(date.slice(8))}
              </span>
              {info?.leave ? <span className="text-rose-600">Leave</span> : null}
              {visits ? (
                <span className="text-gray-800">
                  {visits}
                  <span className="hidden sm:inline"> visit{visits === 1 ? "" : "s"}</span>
                  <span className="sm:hidden"> ✓</span>
                </span>
              ) : null}
              {free && date >= today ? (
                <span className="text-amber-700">
                  {free}
                  <span className="hidden sm:inline"> free</span>
                  <span className="sm:hidden"> ○</span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {selected ? (
        <div className="mt-5 rounded-xl border bg-gray-50 p-4">
          <p className="mb-3 font-semibold text-gray-900">
            {new Date(`${selected}T12:00:00Z`).toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "UTC",
            })}
            {day?.leave ? <span className="ml-2 text-sm font-normal text-rose-600">On leave: {day.leave}</span> : null}
          </p>
          {!day || (day.bookings.length === 0 && day.slots.length === 0) ? (
            <p className="text-sm text-gray-500">No slots or appointments on this day.</p>
          ) : (
            <ul className="space-y-2">
              {[
                ...day.bookings.map((b) => ({ time: b.time, booking: b, slot: null })),
                ...day.slots.filter((s) => !s.booked).map((s) => ({ time: s.time, booking: null, slot: s })),
              ]
                .sort((a, b) => a.time.localeCompare(b.time))
                .map((item, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-3 rounded-lg bg-white px-3 py-2 text-sm">
                    <span className="w-12 font-mono text-gray-700">{item.time}</span>
                    {item.booking ? (
                      <>
                        <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLE[item.booking.status]}`}>
                          {item.booking.status === "booked" ? "upcoming" : item.booking.status}
                        </span>
                        <span className="text-gray-800">
                          {item.booking.patient ?? "Booked"}
                          {item.booking.kind === "special" ? " · Special appointment" : " · Daily slot"}
                        </span>
                        {item.booking.reason ? <span className="text-gray-500">— {item.booking.reason}</span> : null}
                      </>
                    ) : (
                      <>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                          {selected < today ? "not booked" : "free"}
                        </span>
                        <span className="text-gray-600">
                          {item.slot?.duration} min{item.slot?.location ? ` · ${item.slot.location}` : ""}
                        </span>
                      </>
                    )}
                  </li>
                ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="mt-3 text-xs text-gray-400">Click a day to see its schedule.</p>
      )}
    </div>
  );
}
