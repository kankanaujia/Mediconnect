import { NextResponse } from "next/server";
import { logPatientAccess } from "@/lib/accessLog";
import { requireAdmin } from "@/lib/adminAuth";
import { enrichBookings } from "@/lib/bookingQueries";
import { bookingListParams, bookingPage } from "@/lib/bookingList";

// GET /api/admin/bookings?status=booked|completed|cancelled|all&q=name&offset=0&limit=50
// One page of bookings, newest first; q matches patient or doctor name.
export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const rows = await bookingPage(bookingListParams(req));
    await logPatientAccess(
      auth.session,
      rows.map((row) => ({ patientId: row.patient_id, bookingId: row.id })),
      "Viewed appointment list (admin)"
    );
    return NextResponse.json(await enrichBookings(rows));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
