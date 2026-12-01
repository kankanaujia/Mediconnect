// Adds real hospitals in more cities, with demo doctors, slots and demo logins,
// so the app can be shown city by city. Safe to run again.
//
//   node scripts/seed-cities.mjs           -> add city data
//   node scripts/seed-cities.mjs --remove  -> remove everything this script added
//
// Hospitals are real (name and address); every doctor, patient and hospital
// login is fake demo data with the password "demo123".
// Everything it creates is listed in scripts/.city-seed.json so --remove can undo it.

import { randomBytes, scryptSync, createHash } from "crypto";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";

const RECORD = "scripts/.city-seed.json";
const DEMO_PASSWORD = "demo123";

function loadEnv(file) {
  const env = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return env;
}

const env = { ...loadEnv(".env.local"), ...process.env };
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const emptyRecord = { hospitals: [], doctors: [], patients: [], hospitalUsers: [], slots: [], schedules: [], addressFilled: [] };
const record = existsSync(RECORD) ? { ...emptyRecord, ...JSON.parse(readFileSync(RECORD, "utf8")) } : emptyRecord;
const save = () => writeFileSync(RECORD, JSON.stringify(record, null, 1));

function hashPassword(plain) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(plain, salt, 64).toString("hex")}`;
}

function pick(id, min, max) {
  const n = parseInt(createHash("sha256").update(id).digest("hex").slice(0, 8), 16);
  return min + (n % (max - min + 1));
}

function istDate(offsetDays) {
  return new Date(Date.now() + 5.5 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);
}

// Addresses for the Patiala hospitals already in the database (filled only if empty).
const PATIALA_ADDRESSES = {
  "Manipal Hospital": "Bhupindra Road, Near 22 No. Phatak, Patiala, Punjab 147001",
  "Amar Hospital": "27, Income Tax Office Rd, Bank Colony, Patiala, Punjab 147001",
  "Rajindra Hospital": "Sangrur Road, New Lal Bagh Colony, Patiala, Punjab 147001",
  "Park Hospital": "Heera Bagh, Patiala, Punjab 147002",
  "Patiala Heart Institute and Multispeciality Hospital": "2, Jagdish Marg, Rattan Nagar, Patiala, Punjab 147001",
};

// Real hospitals per city; doctors are demo data.
const CITY_DATA = [
  {
    city: "Chandigarh",
    hospitals: [
      { name: "PGIMER Chandigarh", address: "Sector 12, Chandigarh 160012", rating: 4.6,
        doctors: [["Dr. Arjun Bedi", "Cardiology"], ["Dr. Meera Sood", "Neurology"]] },
      { name: "Government Medical College and Hospital", address: "Sector 32-B, Chandigarh 160030", rating: 4.3,
        doctors: [["Dr. Harpreet Gill", "Pediatrics"], ["Dr. Nitin Khanna", "Orthopedics"]] },
      { name: "Healing Hospital", address: "SCO 18-19, Sector 34-A, Chandigarh 160022", rating: 4.2,
        doctors: [["Dr. Simran Ahuja", "Dermatology"], ["Dr. Karan Walia", "Gastroenterology"]] },
    ],
  },
  {
    city: "Ludhiana",
    hospitals: [
      { name: "Dayanand Medical College and Hospital", address: "Tagore Nagar, Civil Lines, Ludhiana, Punjab 141001", rating: 4.5,
        doctors: [["Dr. Gurleen Sandhu", "Cardiology"], ["Dr. Vivek Arora", "Oncology"]] },
      { name: "Christian Medical College and Hospital", address: "Brown Road, Ludhiana, Punjab 141008", rating: 4.4,
        doctors: [["Dr. Anita Thomas", "Pediatrics"], ["Dr. Rohit Grover", "Psychiatry"]] },
      { name: "Fortis Hospital Ludhiana", address: "Chandigarh Road, Mundian Kalan, Ludhiana, Punjab 141123", rating: 4.3,
        doctors: [["Dr. Jaspreet Kaur", "Dermatology"], ["Dr. Manish Bansal", "Orthopedics"]] },
    ],
  },
  {
    city: "Amritsar",
    hospitals: [
      { name: "Amandeep Hospital", address: "Model Town, G.T. Road, Amritsar, Punjab 143001", rating: 4.4,
        doctors: [["Dr. Amandeep Randhawa", "Orthopedics"], ["Dr. Kirti Mehra", "Gastroenterology"]] },
      { name: "Fortis Escorts Hospital Amritsar", address: "Majitha Verka Bypass Road, Amritsar, Punjab 143004", rating: 4.3,
        doctors: [["Dr. Sukhwinder Bajwa", "Cardiology"], ["Dr. Pallavi Chopra", "Neurology"]] },
      { name: "Guru Nanak Dev Hospital", address: "Majitha Road, Amritsar, Punjab 143001", rating: 4.0,
        doctors: [["Dr. Ravneet Dhillon", "Pediatrics"], ["Dr. Ajay Tandon", "Psychiatry"]] },
    ],
  },
  {
    city: "Delhi",
    hospitals: [
      { name: "AIIMS New Delhi", address: "Ansari Nagar, New Delhi 110029", rating: 4.7,
        doctors: [["Dr. Sanjay Verma", "Neurology"], ["Dr. Kavita Rao", "Oncology"]] },
      { name: "Sir Ganga Ram Hospital", address: "Rajinder Nagar, New Delhi 110060", rating: 4.5,
        doctors: [["Dr. Rakesh Malhotra", "Gastroenterology"], ["Dr. Shalini Jain", "Dermatology"]] },
      { name: "Indraprastha Apollo Hospitals", address: "Sarita Vihar, Delhi Mathura Road, New Delhi 110076", rating: 4.4,
        doctors: [["Dr. Abhinav Saxena", "Cardiology"], ["Dr. Nandini Iyer", "Pediatrics"]] },
      { name: "Max Super Speciality Hospital, Saket", address: "1-2 Press Enclave Road, Saket, New Delhi 110017", rating: 4.5,
        doctors: [["Dr. Varun Khurana", "Orthopedics"], ["Dr. Ishita Kapoor", "Psychiatry"]] },
    ],
  },
];

// One hospital-staff login per city (the hospital it manages).
const HOSPITAL_LOGINS = [
  ["hospital.patiala@demo.com", "Amar Hospital", "Patiala Hospital Desk"],
  ["hospital.chandigarh@demo.com", "PGIMER Chandigarh", "Chandigarh Hospital Desk"],
  ["hospital.ludhiana@demo.com", "Dayanand Medical College and Hospital", "Ludhiana Hospital Desk"],
  ["hospital.amritsar@demo.com", "Amandeep Hospital", "Amritsar Hospital Desk"],
  ["hospital.delhi@demo.com", "AIIMS New Delhi", "Delhi Hospital Desk"],
];

// One demo patient per new city (patient@demo.com already lives in Patiala).
const PATIENTS = [
  ["patient.chandigarh@demo.com", "Riya Chandigarh", "Sector 22", "Chandigarh", "Female"],
  ["patient.ludhiana@demo.com", "Aman Ludhiana", "Model Town", "Ludhiana", "Male"],
  ["patient.amritsar@demo.com", "Simran Amritsar", "Ranjit Avenue", "Amritsar", "Female"],
  ["patient.delhi@demo.com", "Rahul Delhi", "Lajpat Nagar", "Delhi", "Male"],
];

const degree = {
  Cardiology: "MBBS, MD (Medicine), DM (Cardiology)",
  Dermatology: "MBBS, MD (Dermatology)",
  Gastroenterology: "MBBS, MD (Medicine), DM (Gastroenterology)",
  Neurology: "MBBS, MD (Medicine), DM (Neurology)",
  Oncology: "MBBS, MD (Radiotherapy)",
  Orthopedics: "MBBS, MS (Orthopaedics)",
  Pediatrics: "MBBS, MD (Paediatrics)",
  Psychiatry: "MBBS, MD (Psychiatry)",
};
const focus = {
  Cardiology: "heart health, blood pressure and chest pain",
  Dermatology: "skin, hair and allergy conditions",
  Gastroenterology: "stomach, liver and digestive problems",
  Neurology: "headaches, epilepsy and nerve disorders",
  Oncology: "cancer screening and treatment planning",
  Orthopedics: "bone, joint and sports injuries",
  Pediatrics: "the health of babies, children and teenagers",
  Psychiatry: "anxiety, depression and sleep problems",
};

const emailFor = (name) =>
  name.replace(/^Dr\.\s*/, "").toLowerCase().replace(/[^a-z ]/g, "").trim().replace(/\s+/g, ".") + "@demo.com";

async function insertOne(table, row, list) {
  const { data, error } = await sb.from(table).insert(row).select("id").single();
  if (error) throw new Error(`${table}: ${error.message}`);
  record[list].push(data.id);
  save();
  return data.id;
}

async function seed() {
  // 1. Patiala addresses
  for (const [name, address] of Object.entries(PATIALA_ADDRESSES)) {
    const { data } = await sb.from("hospitals").select("id, address").ilike("name", `${name}%`).maybeSingle();
    if (data && !data.address) {
      await sb.from("hospitals").update({ address }).eq("id", data.id);
      record.addressFilled.push(data.id);
      save();
    }
  }

  // 2. Hospitals and doctors
  const newDoctors = [];
  for (const { city, hospitals } of CITY_DATA) {
    for (const h of hospitals) {
      let { data: hospital } = await sb.from("hospitals").select("id").eq("name", h.name).maybeSingle();
      const hospitalId =
        hospital?.id ??
        (await insertOne(
          "hospitals",
          { name: h.name, location: city, address: h.address, rating: h.rating, approved: true },
          "hospitals"
        ));
      for (const [name, specialization] of h.doctors) {
        const email = emailFor(name);
        const { data: existing } = await sb.from("doctors").select("id").eq("email", email).maybeSingle();
        if (existing) continue;
        const years = pick(email, 5, 24);
        const id = await insertOne(
          "doctors",
          {
            name,
            email,
            password: hashPassword(DEMO_PASSWORD),
            specialization,
            hospital_id: hospitalId,
            approved: true,
            qualifications: degree[specialization],
            experience_years: years,
            consultation_fee: pick(email + "fee", 4, 10) * 100,
            bio: `${name} is a ${specialization.toLowerCase()} specialist at ${h.name}, ${city}, with ${years} years of experience, focusing on ${focus[specialization]}.`,
          },
          "doctors"
        );
        newDoctors.push(id);
      }
      console.log(`${city}: ${h.name}`);
    }
  }

  // 3. Weekly schedule (Mon-Sat) and slots for the next 14 days for the new doctors
  const scheduleRows = [];
  const slotRows = [];
  for (const id of newDoctors) {
    for (let day = 1; day <= 6; day++) {
      scheduleRows.push(
        { doctor_id: id, day_of_week: day, title: "Daily Slot 1", start_time: "10:00", end_time: "11:00", notes: "OPD" },
        { doctor_id: id, day_of_week: day, title: "Daily Slot 2", start_time: "11:00", end_time: "12:00", notes: "OPD" },
        { doctor_id: id, day_of_week: day, title: "Special Appointment", start_time: "16:00", end_time: "18:00", notes: "Special appointments" }
      );
    }
    const room = `OPD Room ${pick(id + "room", 1, 12)}`;
    for (let offset = 1; offset <= 14; offset++) {
      const date = istDate(offset);
      if (new Date(`${date}T12:00:00Z`).getUTCDay() === 0) continue;
      for (const time of ["10:00:00", "11:00:00", "12:00:00"]) {
        slotRows.push({ doctor_id: id, date: `${date}T${time}`, duration: 20, location: room, is_booked: false });
      }
    }
  }
  for (const [table, rows, list] of [["doctor_schedules", scheduleRows, "schedules"], ["slots", slotRows, "slots"]]) {
    for (let i = 0; i < rows.length; i += 200) {
      const { data, error } = await sb.from(table).insert(rows.slice(i, i + 200)).select("id");
      if (error) throw new Error(`${table}: ${error.message}`);
      record[list].push(...data.map((r) => r.id));
      save();
    }
  }
  console.log(`new doctors: ${newDoctors.length}, schedule rows: ${scheduleRows.length}, slots: ${slotRows.length}`);

  // 4. Hospital-staff logins
  for (const [email, hospitalName, name] of HOSPITAL_LOGINS) {
    const { data: existing } = await sb.from("hospital_users").select("id").eq("email", email).maybeSingle();
    if (existing) continue;
    const { data: hospital } = await sb.from("hospitals").select("id").ilike("name", `${hospitalName}%`).maybeSingle();
    if (!hospital) {
      console.log(`skipped ${email}: hospital ${hospitalName} not found`);
      continue;
    }
    await insertOne(
      "hospital_users",
      { hospital_id: hospital.id, name, email, password: hashPassword(DEMO_PASSWORD) },
      "hospitalUsers"
    );
  }

  // 5. Demo patients
  for (const [email, name, area, city, gender] of PATIENTS) {
    const { data: existing } = await sb.from("patients").select("id").eq("email", email).maybeSingle();
    if (existing) continue;
    await insertOne(
      "patients",
      {
        name,
        email,
        password: hashPassword(DEMO_PASSWORD),
        phone: "",
        address: `${area}, ${city}\n__MEDICONNECT_PATIENT_META__${JSON.stringify({ location: city, gender, date_of_birth: "2000-01-15" })}`,
        consent_at: new Date().toISOString(),
      },
      "patients"
    );
  }
  console.log("Done. All demo logins use the password in DEMO_PASSWORD at the top of this file.");
}

async function remove() {
  if (existsSync("scripts/.rebalance.json")) {
    console.log("Some Patiala doctors were moved into these hospitals. Run `node scripts/rebalance-doctors.mjs --undo` first.");
    return;
  }
  const del = async (table, ids, label) => {
    if (!ids.length) return;
    const { data, error } = await sb.from(table).delete().in("id", ids).select("id");
    console.log(`${label}: ${error ? "ERROR " + error.message : data.length + " removed"}`);
  };
  if (record.patients.length) await sb.from("bookings").delete().in("patient_id", record.patients);
  if (record.doctors.length) await sb.from("bookings").delete().in("doctor_id", record.doctors);
  await del("slots", record.slots, "slots");
  await del("doctor_schedules", record.schedules, "schedule entries");
  await del("hospital_users", record.hospitalUsers, "hospital logins");
  await del("patients", record.patients, "demo patients");
  await del("doctors", record.doctors, "demo doctors");
  await del("hospitals", record.hospitals, "hospitals");
  for (const id of record.addressFilled) await sb.from("hospitals").update({ address: null }).eq("id", id);
  writeFileSync(RECORD, JSON.stringify(emptyRecord, null, 1));
}

if (process.argv.includes("--remove")) await remove();
else await seed();
