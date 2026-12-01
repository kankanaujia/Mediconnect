import { NextResponse } from "next/server";
import { logPatientAccess } from "@/lib/accessLog";
import { requireHospital } from "@/lib/hospitalAuth";
import { enrichBookings } from "@/lib/bookingQueries";
import { bookingListParams, bookingPage } from "@/lib/bookingList";

// GET /api/hospital/bookings?status=booked|completed|cancelled|all&q=name&offset=0&limit=50
// One page of this hospital's bookings, newest first; q matches patient or doctor name.
export async function GET(req: Request) {
  const auth = await requireHospital();
  if (auth.response) return auth.response;

  try {
    const rows = await bookingPage({ ...bookingListParams(req), hospitalId: auth.session.hid });
    await logPatientAccess(
      auth.session,
      rows.map((row) => ({ patientId: row.patient_id, bookingId: row.id })),
      "Viewed appointment list (hospital)"
    );
    return NextResponse.json(await enrichBookings(rows));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
