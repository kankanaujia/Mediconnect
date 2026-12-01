"use client";
/* eslint-disable @next/next/no-img-element -- doctor photos are external URLs entered by doctors, so plain <img> is used */

import Reveal from "@/components/Reveal";
import { scrollToTop } from "@/components/SmoothScroll";
import { DoctorCardsSkeleton } from "@/components/Skeleton";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUp, Search } from "lucide-react";
import { RatingSummary } from "@/components/StarRating";
import { CITY_NAMES, cityFromText, inCity } from "@/lib/cities";
import { TEAM_DOCTOR_IDS } from "@/lib/teamDoctors";
import { useCity } from "@/lib/useCity";

type Doctor = {
  id: string;
  name: string;
  specialization: string;
  image_url: string | null;
  hospital_id: string;
  hospital_name: string;
  hospital_location?: string;
  experience_years: number | null;
  consultation_fee: number | null;
  rating: number | null;
  review_count: number;
};

type Hospital = { id: string; name: string; location?: string | null };

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [hospital, setHospital] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [sort, setSort] = useState("name");
  // Starts on the patient's city; "All cities" shows everyone.
  const [sharedCity, setSharedCity] = useCity();
  const [allCities, setAllCities] = useState(false);
  const city = allCities ? "" : sharedCity;

  useEffect(() => {
    let cancelled = false;

    void Promise.all([
      fetch("/api/doctors").then((r) => r.json()),
      fetch("/api/hospitals").then((res) => res.json()).then((data) => ({ data: Array.isArray(data) ? data : [] })),
    ]).then(([doctorData, hospitalResult]) => {
      if (cancelled) return;
      setDoctors(Array.isArray(doctorData) ? doctorData : []);
      setHospitals((hospitalResult.data as Hospital[]) ?? []);
      setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const specializations = useMemo(
    () => [...new Set(doctors.map((d) => d.specialization))].sort(),
    [doctors]
  );

  const cities = CITY_NAMES;

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = doctors.filter(
      (d) =>
        (!hospital || d.hospital_id === hospital) &&
        inCity(d.hospital_location, city) &&
        (!specialization || d.specialization === specialization) &&
        (!term ||
          [d.name, d.specialization, d.hospital_name].some((f) => f.toLowerCase().includes(term)))
    );

    if (sort === "rating") {
      return [...list].sort(
        (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.review_count - a.review_count
      );
    }
    if (sort === "experience") {
      return [...list].sort((a, b) => (b.experience_years ?? -1) - (a.experience_years ?? -1));
    }
    return list;
  }, [doctors, hospital, specialization, search, sort, city]);

  const hasFilters = Boolean(search || hospital || specialization);

  // City -> hospital -> doctors. Hospitals with team doctors come first in a city,
  // and team doctors come first in their hospital.
  const groups = useMemo(() => {
    const cityMap = new Map<string, Map<string, Doctor[]>>();
    for (const d of visible) {
      const cityName = cityFromText(d.hospital_location) || d.hospital_location?.trim() || "Other";
      if (!cityMap.has(cityName)) cityMap.set(cityName, new Map());
      const hospitals = cityMap.get(cityName)!;
      const key = d.hospital_name || "Other";
      hospitals.set(key, [...(hospitals.get(key) ?? []), d]);
    }
    const team = (d: Doctor) => (TEAM_DOCTOR_IDS.has(d.id) ? 1 : 0);
    const cityRank = (c: string) => (CITY_NAMES.includes(c) ? CITY_NAMES.indexOf(c) : CITY_NAMES.length);
    return [...cityMap.entries()]
      .sort(([a], [b]) => cityRank(a) - cityRank(b) || a.localeCompare(b))
      .map(([cityName, hospitals]) => ({
        city: cityName,
        hospitals: [...hospitals.entries()]
          .map(([name, docs]) => ({ name, doctors: [...docs].sort((a, b) => team(b) - team(a)) }))
          .sort(
            (a, b) =>
              b.doctors.filter((d) => team(d)).length - a.doctors.filter((d) => team(d)).length ||
              a.name.localeCompare(b.name)
          ),
      }));
  }, [visible]);

  // One chip per city when several cities are shown, otherwise one per hospital.
  const jumps = useMemo(
    () =>
      groups.length > 1
        ? groups.map((g) => ({ id: anchorId(g.city), label: g.city }))
        : (groups[0]?.hospitals ?? []).map((h) => ({ id: anchorId(h.name), label: h.name.trim() })),
    [groups],
  );

  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 900);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="bg-white">
      <section className="w-full bg-gradient-to-r from-[#dfe8ee] via-[#d6e3ea] to-[#cfdde6] px-5 pb-16 pt-28 md:py-36 md:pt-48 text-center">
        <h1 className="text-4xl md:text-[64px] font-serif font-extrabold text-gray-800">
          Find Your Medical <span className="text-[#80c8f6]">Specialist</span>
        </h1>
        <p className="mt-6 text-gray-500 font-serif text-base md:text-lg max-w-3xl mx-auto leading-relaxed">
          Browse our extensive network of healthcare professionals across various specialties.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 md:px-6 py-10">
        <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
          <label className="flex min-w-0 items-center gap-2 rounded-lg border px-4 py-3 text-gray-600">
            <Search className="h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by doctor, specialty or hospital"
              className="w-full min-w-0 outline-none"
            />
          </label>
          <select
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            className="w-full min-w-0 rounded-lg border px-4 py-3 text-gray-600"
          >
            <option value="">All specialties</option>
            {specializations.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={city}
            onChange={(e) => {
              setAllCities(!e.target.value);
              if (e.target.value) setSharedCity(e.target.value);
              setHospital("");
            }}
            className="w-full min-w-0 rounded-lg border px-4 py-3 text-gray-600"
            aria-label="City"
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={hospital}
            onChange={(e) => setHospital(e.target.value)}
            className="w-full min-w-0 rounded-lg border px-4 py-3 text-gray-600"
          >
            <option value="">All hospitals</option>
            {hospitals
              .filter((h) => inCity(h.location, city))
              .map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full min-w-0 rounded-lg border px-4 py-3 text-gray-600"
          >
            <option value="name">Sort: Name</option>
            <option value="rating">Sort: Top rated</option>
            <option value="experience">Sort: Most experienced</option>
          </select>
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
          <span>
            {loaded ? `${visible.length} doctor${visible.length === 1 ? "" : "s"} found` : "Loading doctors..."}
          </span>
          {hasFilters ? (
            <button
              onClick={() => {
                setSearch("");
                setHospital("");
                setSpecialization("");
              }}
              className="text-blue-500 hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 md:px-6 pb-16">
        {loaded && visible.length === 0 ? (
          <p className="rounded-xl border p-8 text-center text-gray-500">
            No doctors match your search{city ? ` in ${city}` : ""}. Try a different specialty, hospital or city.
          </p>
        ) : null}

        {!loaded ? <DoctorCardsSkeleton /> : null}
        {jumps.length > 1 ? (
          <nav aria-label="Jump to" className="mb-10 flex flex-wrap gap-2">
            {jumps.map((j) => (
              <a
                key={j.id}
                href={`#${j.id}`}
                className="rounded-full border border-gray-300 px-4 py-1.5 text-sm text-gray-700 transition hover:border-gray-800 hover:bg-gray-900 hover:text-white"
              >
                {j.label}
              </a>
            ))}
          </nav>
        ) : null}
        <div className="space-y-14">
          {groups.map((group) => (
            <div key={group.city} id={anchorId(group.city)} className="scroll-mt-28">
              <p className="mb-6 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-600">{group.city}</p>
              <div className="space-y-10">
                {group.hospitals.map((h) => (
                  <div key={h.name} id={anchorId(h.name)} className="scroll-mt-28">
                    <h2 className="mb-5 border-b pb-2 font-serif text-2xl font-semibold text-gray-800">
                      {h.name}
                      <span className="ml-2 text-sm font-normal text-gray-400">
                        {h.doctors.length} doctor{h.doctors.length === 1 ? "" : "s"}
                      </span>
                    </h2>
                    <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                      {h.doctors.map((doc, i) => (
                        <Reveal key={doc.id} index={i % 3}>
                        <Link
                          href={`/Doctors/${doc.id}`}
                          className="group card-lift block h-full rounded-xl border bg-white p-5 text-gray-600"
                        >
                          <div className="mb-4 h-72 overflow-hidden rounded-lg bg-gray-100">
                            {doc.image_url ? (
                              <img
                                src={doc.image_url}
                                alt={doc.name}
                                className="card-zoom h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-serif text-5xl text-gray-400">
                                {doc.name.replace(/^Dr\.?\s*/, "").charAt(0)}
                              </div>
                            )}
                          </div>
                          <h3 className="font-serif text-xl font-semibold text-gray-800">{doc.name}</h3>
                          <p className="mt-1 text-gray-500">
                            {doc.specialization} • {doc.hospital_name}
                            {doc.hospital_location ? `, ${doc.hospital_location}` : ""}
                          </p>
                          <div className="mt-2">
                            <RatingSummary rating={doc.rating} count={doc.review_count} />
                          </div>
                          <div className="mt-3 flex items-center justify-between text-sm">
                            <span>
                              {doc.experience_years !== null ? `${doc.experience_years} yrs experience` : ""}
                            </span>
                            <span className="font-medium underline">VIEW PROFILE →</span>
                          </div>
                        </Link>
                        </Reveal>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      {showTop ? (
        <button
          type="button"
          onClick={scrollToTop}
          className="fixed bottom-24 right-6 z-40 rounded-full bg-gray-900 p-3 text-white shadow-lg transition hover:bg-black"
          aria-label="Back to top"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      ) : null}
    </div>
  );
}

/** Anchor id for a city or hospital heading, e.g. "Park Hospital" -> "park-hospital". */
function anchorId(name: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
