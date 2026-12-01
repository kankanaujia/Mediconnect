import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireAdmin } from "@/lib/adminAuth";
import { bookingStats } from "@/lib/bookingStats";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  const [patients, doctors, hospitals, b] = await Promise.all([
    supabaseAdmin.from("patients").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("doctors").select("approved, rejected_at"),
    supabaseAdmin.from("hospitals").select("id", { count: "exact", head: true }),
    bookingStats(),
  ]);

  const doctorRows = doctors.data ?? [];

  return NextResponse.json({
    patients: patients.count ?? 0,
    hospitals: hospitals.count ?? 0,
    doctors: {
      approved: doctorRows.filter((d) => d.approved === true).length,
      pending: doctorRows.filter((d) => d.approved !== true && !d.rejected_at).length,
      rejected: doctorRows.filter((d) => d.approved !== true && d.rejected_at).length,
    },
    bookings: {
      total: b.total,
      booked: b.booked,
      completed: b.completed,
      cancelled: b.cancelled,
      paid: b.paid,
    },
    revenuePaise: b.revenuePaise,
  });
}
