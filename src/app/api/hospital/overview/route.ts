import { NextResponse } from "next/server";
import { bookingStats } from "@/lib/bookingStats";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireHospital } from "@/lib/hospitalAuth";

// Numbers for the hospital panel's overview tab.
export async function GET() {
  const auth = await requireHospital();
  if (auth.response) return auth.response;
  const hid = auth.session.hid;

  const [hospital, doctors, bookings, requests] = await Promise.all([
    supabaseAdmin
      .from("hospitals")
      .select("id, name, location, address, phone_number, email, registration_number")
      .eq("id", hid)
      .single(),
    supabaseAdmin.from("doctors").select("id, approved, rejected_at").eq("hospital_id", hid),
    bookingStats(hid),
    supabaseAdmin
      .from("doctor_requests")
      .select("id", { count: "exact", head: true })
      .eq("hospital_id", hid)
      .eq("status", "pending"),
  ]);

  const doctorRows = doctors.data ?? [];

  return NextResponse.json({
    hospital: hospital.data,
    doctors: {
      approved: doctorRows.filter((d) => d.approved === true).length,
      pending: doctorRows.filter((d) => d.approved !== true && !d.rejected_at).length,
    },
    bookings: {
      today: bookings.today,
      upcoming: bookings.upcoming,
      completed: bookings.completed,
      cancelled: bookings.cancelled,
    },
    revenuePaise: bookings.revenuePaise,
    pendingRequests: requests.count ?? 0,
    next7: bookings.next7,
  });
}
