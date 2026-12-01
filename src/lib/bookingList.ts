import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { BookingRow } from "@/lib/bookingQueries";

const STATUSES = ["booked", "completed", "cancelled"];
export const BOOKING_PAGE_SIZE = 50;

/** Reads ?status=&q=&offset=&limit= for a bookings list. */
export function bookingListParams(req: Request) {
  const params = new URL(req.url).searchParams;
  const status = params.get("status") ?? "all";
  return {
    status: STATUSES.includes(status) ? status : "all",
    // Letters, digits, spaces, dots and hyphens only: safe inside a PostgREST filter.
    q: (params.get("q") ?? "").replace(/[^\p{L}\p{N} .-]/gu, "").trim().slice(0, 60),
    offset: Math.max(0, Number(params.get("offset")) || 0),
    limit: Math.min(100, Math.max(1, Number(params.get("limit")) || BOOKING_PAGE_SIZE)),
  };
}

/**
 * One page of bookings, newest first. `q` matches the patient's or the doctor's
 * name. `hospitalId` limits the list to one hospital.
 */
export async function bookingPage(opts: {
  status: string;
  q: string;
  offset: number;
  limit: number;
  hospitalId?: string;
}) {
  let query = supabaseAdmin
    .from("bookings")
    .select("*")
    .order("appointment_date", { ascending: false })
    .order("appointment_time", { ascending: false })
    .order("id")
    .range(opts.offset, opts.offset + opts.limit - 1);

  if (opts.hospitalId) query = query.eq("hospital_id", opts.hospitalId);
  if (opts.status !== "all") query = query.eq("status", opts.status);

  if (opts.q) {
    const pattern = `%${opts.q}%`;
    const [patients, doctors] = await Promise.all([
      supabaseAdmin.from("patients").select("id").ilike("name", pattern).limit(200),
      supabaseAdmin.from("doctors").select("id").ilike("name", pattern).limit(200),
    ]);
    const patientIds = (patients.data ?? []).map((p) => p.id);
    const doctorIds = (doctors.data ?? []).map((d) => d.id);
    if (!patientIds.length && !doctorIds.length) return [];
    const parts = [
      patientIds.length ? `patient_id.in.(${patientIds.join(",")})` : "",
      doctorIds.length ? `doctor_id.in.(${doctorIds.join(",")})` : "",
    ].filter(Boolean);
    query = query.or(parts.join(","));
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as BookingRow[];
}
