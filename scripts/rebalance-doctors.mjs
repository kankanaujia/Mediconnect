// Spreads demo doctors so every hospital has a similar number (Patiala ~4, other cities 3).
// Only moves @demo.com doctors with no bookings; team accounts and test logins stay.
//
//   node scripts/rebalance-doctors.mjs         -> move doctors
//   node scripts/rebalance-doctors.mjs --undo  -> put them back where they were
//
// Original hospitals are saved in scripts/.rebalance.json for --undo.
// Run --undo before `node scripts/seed-cities.mjs --remove`.

import { existsSync, readFileSync, writeFileSync, unlinkSync } from "fs";
import { createClient } from "@supabase/supabase-js";

const RECORD = "scripts/.rebalance.json";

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

// doctor email -> hospital name it moves to
const MOVES = {
  "aditi@demo.com": "Amar Hospital",
  "snehakapoor@demo.com": "Amar Hospital",
  "ndesai@demo.com": "Amar Hospital",
  "kvsingh@demo.com": "PGIMER Chandigarh",
  "hemant@demo.com": "Government Medical College and Hospital",
  "rmehta@demo.com": "Healing Hospital",
  "nnidhish@demo.com": "Dayanand Medical College and Hospital",
  "subhala@demo.com": "Christian Medical College and Hospital",
  "riya@demo.com": "Fortis Hospital Ludhiana",
  "ssingh@demo.com": "Amandeep Hospital",
  "chenika@demo.com": "Fortis Escorts Hospital Amritsar",
  "skapoor@demo.com": "Guru Nanak Dev Hospital",
  "rs_singh@demo.com": "AIIMS New Delhi",
  "rbansal@demo.com": "Sir Ganga Ram Hospital",
  "rsingh@demo.com": "Indraprastha Apollo Hospitals",
  "pkapoor@demo.com": "Max Super Speciality Hospital, Saket",
};

async function move() {
  if (existsSync(RECORD)) {
    console.log("Already moved (scripts/.rebalance.json exists). Run --undo first to redo.");
    return;
  }
  const { data: hospitals } = await sb.from("hospitals").select("id, name");
  const { data: doctors } = await sb.from("doctors").select("id, email, name, hospital_id");
  const { data: bookings } = await sb.from("bookings").select("doctor_id");
  const booked = new Set(bookings.map((b) => b.doctor_id));
  const record = [];
  for (const [email, hospitalName] of Object.entries(MOVES)) {
    const doctor = doctors.find((d) => d.email.toLowerCase() === email);
    const hospital = hospitals.find((h) => h.name.trim() === hospitalName);
    if (!doctor || !hospital) { console.log(`skipped ${email}: not found`); continue; }
    if (booked.has(doctor.id)) { console.log(`skipped ${doctor.name}: has bookings`); continue; }
    const { error } = await sb.from("doctors").update({ hospital_id: hospital.id }).eq("id", doctor.id);
    if (error) { console.log(`error ${doctor.name}: ${error.message}`); continue; }
    record.push({ id: doctor.id, from: doctor.hospital_id, to: hospital.id });
    console.log(`${doctor.name} -> ${hospitalName}`);
  }
  writeFileSync(RECORD, JSON.stringify(record, null, 1));
}

async function undo() {
  if (!existsSync(RECORD)) { console.log("Nothing to undo."); return; }
  for (const { id, from } of JSON.parse(readFileSync(RECORD, "utf8"))) {
    await sb.from("doctors").update({ hospital_id: from }).eq("id", id);
  }
  unlinkSync(RECORD);
  console.log("Doctors moved back.");
}

if (process.argv.includes("--undo")) await undo();
else await move();
