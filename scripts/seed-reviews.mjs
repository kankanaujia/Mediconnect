// Adds demo patient reviews to every doctor, each tied to one of the doctor's
// completed demo visits (from seed-history.mjs). Doctors with more experience
// get more reviews. Safe to run again (doctors that already have reviews are skipped).
//
//   node scripts/seed-reviews.mjs           -> add reviews
//   node scripts/seed-reviews.mjs --remove  -> remove the reviews this script added

import { createHash } from "crypto";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";

const RECORD = "scripts/.reviews-seed.json";
const HISTORY = "scripts/.history-seed.json";

function loadEnv(file) {
  const env = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return env;
}
const env = { ...loadEnv(".env.local"), ...process.env };
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const record = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, "utf8")) : { reviews: [] };
const save = () => writeFileSync(RECORD, JSON.stringify(record));

const rand = (seed) => parseInt(createHash("sha256").update(seed).digest("hex").slice(0, 8), 16) / 0x100000000;
const pick = (seed, list) => list[Math.floor(rand(seed) * list.length)];

const GENERAL = {
  5: [
    "Very patient and explained everything clearly. Highly recommended.",
    "Excellent doctor. Listened carefully and the treatment worked well.",
    "Felt comfortable from the first minute. Clear advice and follow-up plan.",
    "Took time to answer all my questions. Very happy with the visit.",
    "Thorough check-up and a calm, friendly manner.",
  ],
  4: [
    "Good consultation, though I waited a little longer than my slot time.",
    "Helpful and knowledgeable. The clinic was a bit crowded.",
    "Clear diagnosis and sensible medicines. Would visit again.",
    "Polite and professional. Explained the reports well.",
  ],
  3: [
    "Decent consultation but felt a bit rushed.",
    "Advice was fine, the waiting time was long.",
  ],
};
const SPECIFIC = {
  Cardiology: "My blood pressure is finally under control after the new medicines.",
  Dermatology: "My skin cleared up within a few weeks of the treatment.",
  Gastroenterology: "The acidity problem I had for months is much better now.",
  Neurology: "My migraines have reduced a lot since the visit.",
  Oncology: "Explained the reports with care and patience. Very reassuring.",
  Orthopedics: "Knee pain is much better with the exercises suggested.",
  Pediatrics: "Wonderful with children. My son was not scared at all.",
  Psychiatry: "Felt heard and not judged. The sessions are really helping.",
};

async function seed() {
  if (!existsSync(HISTORY)) {
    console.log("Run scripts/seed-history.mjs first: reviews need completed demo visits.");
    return;
  }
  const demoBookings = new Set(JSON.parse(readFileSync(HISTORY, "utf8")).bookings);

  const { data: doctors } = await sb
    .from("doctors")
    .select("id, name, specialization, experience_years")
    .eq("approved", true);
  const { data: existing } = await sb.from("reviews").select("doctor_id");
  const reviewed = new Set(existing.map((r) => r.doctor_id));

  let total = 0;
  for (const d of doctors) {
    if (reviewed.has(d.id)) continue;
    const { data: visits } = await sb
      .from("bookings")
      .select("id, patient_id, appointment_date")
      .eq("doctor_id", d.id)
      .eq("status", "completed")
      .order("appointment_date", { ascending: false })
      .limit(400);
    const pool = (visits ?? []).filter((v) => demoBookings.has(v.id));
    if (!pool.length) continue;

    // 3 to 9 reviews, more for experienced doctors; each from a different visit.
    const years = d.experience_years ?? 5;
    const count = Math.min(pool.length, 3 + Math.round(Math.min(years, 24) / 4) + Math.floor(rand(d.id) * 2));
    const chosen = [...pool].sort((a, b) => rand(d.id + a.id) - rand(d.id + b.id)).slice(0, count);

    const rows = chosen.map((v, i) => {
      const r = rand(v.id + "stars");
      const rating = r < 0.62 ? 5 : r < 0.92 ? 4 : 3;
      const comment =
        rating === 5 && rand(v.id + "spec") < 0.35 ? SPECIFIC[d.specialization] : pick(v.id + "text" + i, GENERAL[rating]);
      return {
        booking_id: v.id,
        patient_id: v.patient_id,
        doctor_id: d.id,
        rating,
        comment,
        created_at: `${v.appointment_date}T${String(14 + Math.floor(rand(v.id + "h") * 7)).padStart(2, "0")}:15:00+05:30`,
      };
    });
    const { data, error } = await sb.from("reviews").insert(rows).select("id");
    if (error) throw new Error(`${d.name}: ${error.message}`);
    record.reviews.push(...data.map((r) => r.id));
    save();
    total += rows.length;
    const avg = rows.reduce((s, r) => s + r.rating, 0) / rows.length;
    console.log(`${d.name.padEnd(28)} ${rows.length} reviews, avg ${avg.toFixed(1)}`);
  }
  console.log(`\nDone: ${total} reviews.`);
}

async function remove() {
  let n = 0;
  for (let i = 0; i < record.reviews.length; i += 300) {
    const { data } = await sb.from("reviews").delete().in("id", record.reviews.slice(i, i + 300)).select("id");
    n += data?.length ?? 0;
  }
  writeFileSync(RECORD, JSON.stringify({ reviews: [] }));
  console.log(`reviews removed: ${n}`);
}

if (process.argv.includes("--remove")) await remove();
else await seed();
