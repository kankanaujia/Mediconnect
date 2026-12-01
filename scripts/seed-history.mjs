// Fills the last 3 months with demo slots and bookings for every doctor, so the
// doctor calendars have a real-looking history. Safe to run again (it skips days
// that already have slots). No real payments: past visits are marked as demo.
//
//   node scripts/seed-history.mjs           -> add history
//   node scripts/seed-history.mjs --remove  -> remove everything this script added
//
// Everything it creates is listed in scripts/.history-seed.json for --remove.

import { createHash, randomBytes, scryptSync } from "crypto";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";

const RECORD = "scripts/.history-seed.json";
const DAYS_BACK = 92;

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

const empty = { patients: [], slots: [], bookings: [] };
const record = existsSync(RECORD) ? { ...empty, ...JSON.parse(readFileSync(RECORD, "utf8")) } : { ...empty };
const save = () => writeFileSync(RECORD, JSON.stringify(record));

// Deterministic "random" number in [0, 1) from a text seed, so re-runs match.
function rand(seed) {
  return parseInt(createHash("sha256").update(seed).digest("hex").slice(0, 8), 16) / 0x100000000;
}
const pick = (seed, list) => list[Math.floor(rand(seed) * list.length)];

function istDate(offsetDays) {
  return new Date(Date.now() + 5.5 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);
}
const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();

const REASONS = {
  Cardiology: ["Chest pain", "Blood pressure follow-up", "ECG review", "Palpitations"],
  Dermatology: ["Skin rash", "Acne treatment", "Hair fall", "Allergy follow-up"],
  Gastroenterology: ["Acidity", "Stomach pain", "Liver function review", "Follow-up visit"],
  Neurology: ["Migraine", "Recurring headaches", "Numbness in hands", "Follow-up visit"],
  Oncology: ["Screening consultation", "Treatment review", "Report discussion", "Follow-up visit"],
  Orthopedics: ["Knee pain", "Back pain", "Sports injury", "Fracture follow-up"],
  Pediatrics: ["Child fever", "Vaccination", "Growth check-up", "Cough and cold"],
  Psychiatry: ["Anxiety", "Sleep problems", "Stress management", "Follow-up visit"],
};

// Past visitors per city (demo accounts that cannot log in).
const FIRST = ["Aarav", "Ishaan", "Kabir", "Rohan", "Arjun", "Vihaan", "Ananya", "Diya", "Saanvi", "Kavya", "Meher", "Tanvi"];
const LAST = ["Sharma", "Gill", "Arora", "Bedi", "Sethi", "Malhotra", "Kaur", "Grewal", "Verma", "Chawla"];
const CITIES = ["Patiala", "Chandigarh", "Ludhiana", "Amritsar", "Delhi"];

function hashPassword(plain) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(plain, salt, 64).toString("hex")}`;
}

async function insertMany(table, rows, list) {
  const ids = [];
  for (let i = 0; i < rows.length; i += 500) {
    const { data, error } = await sb.from(table).insert(rows.slice(i, i + 500)).select("id");
    if (error) throw new Error(`${table}: ${error.message}`);
    ids.push(...data.map((r) => r.id));
    if (list) {
      record[list].push(...data.map((r) => r.id));
      save();
    }
  }
  return ids;
}

async function seed() {
  // 1. Visitor accounts, 6 per city
  const visitorsByCity = {};
  for (const city of CITIES) {
    visitorsByCity[city] = [];
    for (let i = 1; i <= 6; i++) {
      const email = `visitor.${city.toLowerCase()}${i}@demo.invalid`;
      let { data } = await sb.from("patients").select("id").eq("email", email).maybeSingle();
      if (!data) {
        const name = `${pick(email + "f", FIRST)} ${pick(email + "l", LAST)}`;
        const [id] = await insertMany(
          "patients",
          [{
            name,
            email,
            password: hashPassword(randomBytes(18).toString("hex")),
            phone: "",
            address: `${city}\n__MEDICONNECT_PATIENT_META__${JSON.stringify({ location: city })}`,
            consent_at: new Date().toISOString(),
          }],
          "patients"
        );
        data = { id };
      }
      visitorsByCity[city].push(data.id);
    }
  }
  // Demo patients that can log in also get a few past visits in their city.
  const loginPatients = {};
  const demoEmails = { Patiala: "patient@demo.com", Chandigarh: "patient.chandigarh@demo.com", Ludhiana: "patient.ludhiana@demo.com", Amritsar: "patient.amritsar@demo.com", Delhi: "patient.delhi@demo.com" };
  for (const [city, email] of Object.entries(demoEmails)) {
    const { data } = await sb.from("patients").select("id").eq("email", email).maybeSingle();
    if (data) loginPatients[city] = data.id;
  }

  // 2. Doctors and their existing past slots
  const { data: doctors } = await sb
    .from("doctors")
    .select("id, name, specialization, hospital_id, consultation_fee, hospitals(location)")
    .eq("approved", true);
  const from = istDate(-DAYS_BACK);
  const to = istDate(-1);
  const { data: existing } = await sb.from("slots").select("doctor_id, date").gte("date", from).lte("date", `${to}T23:59:59`);
  const hasDay = new Set(existing.map((s) => `${s.doctor_id}|${s.date.slice(0, 10)}`));

  let slotCount = 0;
  let bookingCount = 0;
  const loginVisits = {};
  for (const d of doctors) {
    const city = CITIES.find((c) => (d.hospitals?.location ?? "").includes(c)) ?? "Patiala";
    const offDay = 1 + Math.floor(rand(d.id + "off") * 6); // one weekday off besides Sunday
    const room = `OPD Room ${1 + Math.floor(rand(d.id + "room") * 12)}`;
    const busy = 0.45 + rand(d.id + "busy") * 0.3; // 45-75% of slots get booked

    const slotRows = [];
    const plan = []; // bookings to create, linked to slotRows by index
    for (let back = DAYS_BACK; back >= 1; back--) {
      const date = istDate(-back);
      const wd = weekday(date);
      if (wd === 0 || wd === offDay || hasDay.has(`${d.id}|${date}`)) continue;
      for (const time of ["10:00", "10:30", "11:00", "11:30"]) {
        const key = `${d.id}|${date}|${time}`;
        const booked = rand(key) < busy;
        slotRows.push({ doctor_id: d.id, date: `${date}T${time}:00`, duration: 20, location: room, is_booked: booked });
        if (booked) plan.push({ slotIndex: slotRows.length - 1, date, time, kind: "daily", key });
      }
      // Now and then a special appointment in the evening.
      if (rand(`${d.id}|${date}|special`) < 0.2) {
        const time = pick(`${d.id}|${date}|stime`, ["16:00", "16:40", "17:20"]);
        plan.push({ slotIndex: null, date, time, kind: "special", key: `${d.id}|${date}|${time}` });
      }
    }

    const slotIds = await insertMany("slots", slotRows, "slots");
    slotCount += slotIds.length;

    const bookingRows = plan.map((p) => {
      let patient = pick(p.key + "who", visitorsByCity[city]);
      const loginId = loginPatients[city];
      if (loginId && (loginVisits[loginId] ?? 0) < 4 && rand(p.key + "login") < 0.03) {
        patient = loginId;
        loginVisits[loginId] = (loginVisits[loginId] ?? 0) + 1;
      }
      const cancelled = rand(p.key + "cancel") < 0.12;
      const amount = p.kind === "special" ? Math.round((d.consultation_fee || 700) * 100) : 30000;
      return {
        patient_id: patient,
        doctor_id: d.id,
        hospital_id: d.hospital_id,
        appointment_date: p.date,
        appointment_time: `${p.time}:00`,
        reason: pick(p.key + "why", REASONS[d.specialization] ?? ["Consultation"]),
        kind: p.kind,
        status: cancelled ? "cancelled" : "completed",
        slot_id: p.slotIndex === null ? null : slotIds[p.slotIndex],
        payment_status: cancelled ? "refunded" : "paid",
        payment_id: `demo_pay_history_${p.key.slice(-14).replace(/\W/g, "")}`,
        amount,
        currency: "INR",
        cancelled_at: cancelled ? `${p.date}T08:00:00+05:30` : null,
        cancelled_by: cancelled ? "patient" : null,
        refund_id: cancelled ? "demo_rfnd_history" : null,
        refund_status: cancelled ? "processed" : null,
      };
    });
    // Cancelled visits free their slot again.
    const freed = plan
      .map((p, i) => (bookingRows[i].status === "cancelled" && p.slotIndex !== null ? slotIds[p.slotIndex] : null))
      .filter(Boolean);
    if (freed.length) await sb.from("slots").update({ is_booked: false }).in("id", freed);

    bookingCount += (await insertMany("bookings", bookingRows, "bookings")).length;
    console.log(`${d.name.padEnd(28)} slots ${String(slotIds.length).padStart(3)}  bookings ${bookingRows.length}`);
  }
  console.log(`\nDone: ${slotCount} slots, ${bookingCount} bookings over the last ${DAYS_BACK} days.`);
}

async function remove() {
  const del = async (table, ids, label) => {
    let n = 0;
    for (let i = 0; i < ids.length; i += 300) {
      const { data, error } = await sb.from(table).delete().in("id", ids.slice(i, i + 300)).select("id");
      if (error) { console.log(`${label}: ERROR ${error.message}`); return; }
      n += data.length;
    }
    console.log(`${label}: ${n} removed`);
  };
  await del("bookings", record.bookings, "bookings");
  await del("slots", record.slots, "slots");
  if (record.patients.length) await sb.from("access_logs").delete().in("patient_id", record.patients);
  await del("patients", record.patients, "visitor accounts");
  writeFileSync(RECORD, JSON.stringify(empty));
}

if (process.argv.includes("--remove")) await remove();
else await seed();
