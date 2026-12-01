import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { bookingFromRow } from "@/lib/bookingMeta";
import { logPatientAccess } from "@/lib/accessLog";
import { getSession } from "@/lib/session";
import { calendarWindow, monthDays, type CalendarDay } from "@/lib/doctorCalendar";

// GET /api/doctors/:id/calendar?month=YYYY-MM
// One month of a doctor's schedule: slots, bookings and leave per day.
// Anyone can see times and whether they are booked; patient names and reasons
// are only included for the doctor, their hospital and admins.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const month = new URL(req.url).searchParams.get("month") ?? "";
  const window = calendarWindow();
  if (!/^\d{4}-\d{2}$/.test(month) || month < window.first || month > window.last) {
    return NextResponse.json(
      { error: `Choose a month between ${window.first} and ${window.last}` },
      { status: 400 }
    );
  }

  const { data: doctor } = await supabaseAdmin
    .from("doctors")
    .select("id, hospital_id")
    .eq("id", id)
    .eq("approved", true)
    .maybeSingle();
  if (!doctor) return NextResponse.json({ error: "Doctor not found" }, { status: 404 });

  const session = await getSession();
  const full =
    !!session &&
    (session.role === "admin" ||
      (session.role === "doctor" && session.id === id) ||
      (session.role === "hospital" && session.hid === doctor.hospital_id));

  const dates = monthDays(month);
  const start = dates[0];
  const end = dates[dates.length - 1];

  const [slotsRes, bookingsRes, leavesRes] = await Promise.all([
    supabaseAdmin
      .from("slots")
      .select("id, date, duration, location")
      .eq("doctor_id", id)
      .gte("date", `${start}T00:00:00`)
      .lte("date", `${end}T23:59:59`)
      .order("date")
      .limit(1000),
    supabaseAdmin
      .from("bookings")
      .select("*")
      .eq("doctor_id", id)
      .gte("appointment_date", start)
      .lte("appointment_date", end)
      .limit(1000),
    supabaseAdmin
      .from("doctor_leaves")
      .select("start_date, end_date, reason")
      .eq("doctor_id", id)
      .lte("start_date", end)
      .gte("end_date", start),
  ]);

  const bookings = (bookingsRes.data ?? []).map((row) => ({ row, meta: bookingFromRow(row).meta }));
  const patientIds = full ? [...new Set(bookings.map((b) => b.row.patient_id).filter(Boolean))] : [];
  const { data: patients } = patientIds.length
    ? await supabaseAdmin.from("patients").select("id, name").in("id", patientIds)
    : { data: [] as { id: string; name: string }[] };
  const nameOf = new Map((patients ?? []).map((p) => [p.id, p.name]));

  const days: Record<string, CalendarDay> = {};
  for (const date of dates) days[date] = { slots: [], bookings: [], leave: null };

  for (const leave of leavesRes.data ?? []) {
    for (const date of dates) {
      if (date >= leave.start_date && date <= leave.end_date) days[date].leave = leave.reason || "On leave";
    }
  }

  // A slot is taken by a booking that points at it, or (older rows) by one at the same time.
  const active = bookings.filter((b) => b.meta.status !== "cancelled");
  for (const slot of slotsRes.data ?? []) {
    const date = slot.date.slice(0, 10);
    const time = slot.date.slice(11, 16);
    if (!days[date]) continue;
    const taken = active.some(
      (b) =>
        b.meta.slotId === slot.id ||
        (!b.meta.slotId && b.row.appointment_date === date && b.row.appointment_time.slice(0, 5) === time)
    );
    days[date].slots.push({ time, duration: slot.duration ?? 20, location: slot.location ?? "", booked: taken });
  }

  for (const { row, meta } of bookings) {
    const day = days[row.appointment_date];
    if (!day) continue;
    day.bookings.push({
      id: full ? row.id : undefined,
      time: row.appointment_time.slice(0, 5),
      kind: meta.kind,
      status: meta.status,
      patient: full ? nameOf.get(row.patient_id) ?? "Patient" : undefined,
      reason: full ? (bookingFromRow(row).reason || undefined) : undefined,
    });
  }
  for (const day of Object.values(days)) day.bookings.sort((a, b) => a.time.localeCompare(b.time));

  if (full && session) {
    await logPatientAccess(
      session,
      bookings.map((b) => ({ patientId: b.row.patient_id, bookingId: b.row.id })),
      "Viewed doctor calendar"
    );
  }

  return NextResponse.json({ month, full, window, days });
}
