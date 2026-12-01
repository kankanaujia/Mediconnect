import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { fetchAll } from "@/lib/fetchAll";

function istDate(offsetDays = 0) {
  return new Date(Date.now() + 5.5 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);
}

/**
 * Booking numbers for the admin and hospital dashboards, counted by the
 * database instead of loading every booking. `hospitalId` limits them to one hospital.
 */
export async function bookingStats(hospitalId?: string) {
  const count = () => {
    const q = supabaseAdmin.from("bookings").select("id", { count: "exact", head: true });
    return hospitalId ? q.eq("hospital_id", hospitalId) : q;
  };
  const today = istDate();
  const weekEnd = istDate(6);

  const [total, booked, completed, cancelled, paid, todayBooked, upcoming, paidRows, week] = await Promise.all([
    count(),
    count().eq("status", "booked"),
    count().eq("status", "completed"),
    count().eq("status", "cancelled"),
    count().eq("payment_status", "paid"),
    count().eq("status", "booked").eq("appointment_date", today),
    count().eq("status", "booked").gte("appointment_date", today),
    // Revenue needs the amounts; only that one column is read.
    fetchAll(() => {
      const q = supabaseAdmin.from("bookings").select("amount").eq("payment_status", "paid").order("id");
      return hospitalId ? q.eq("hospital_id", hospitalId) : q;
    }),
    (() => {
      const q = supabaseAdmin
        .from("bookings")
        .select("appointment_date")
        .eq("status", "booked")
        .gte("appointment_date", today)
        .lte("appointment_date", weekEnd)
        .limit(1000);
      return hospitalId ? q.eq("hospital_id", hospitalId) : q;
    })(),
  ]);

  const next7 = Array.from({ length: 7 }, (_, i) => {
    const date = istDate(i);
    return { date, count: (week.data ?? []).filter((b) => b.appointment_date === date).length };
  });

  return {
    total: total.count ?? 0,
    booked: booked.count ?? 0,
    completed: completed.count ?? 0,
    cancelled: cancelled.count ?? 0,
    paid: paid.count ?? 0,
    today: todayBooked.count ?? 0,
    upcoming: upcoming.count ?? 0,
    revenuePaise: (paidRows as { amount: number | null }[]).reduce((sum, b) => sum + (b.amount ?? 0), 0),
    next7,
  };
}
