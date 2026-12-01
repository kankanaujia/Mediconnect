"use client";

import { MapListSkeleton } from "@/components/Skeleton";
import { useEffect, useMemo, useState } from "react";
import CitySelect from "@/components/CitySelect";
import { inCity } from "@/lib/cities";
import { useCity } from "@/lib/useCity";

type Hospital = {
  id: string;
  name: string;
  location: string;
  address?: string | null;
  phone_number: string | null;
  rating: number | null;
};

/**
 * Map plus list of partner hospitals in the city the user is browsing.
 * `compact` is the smaller version used inside the patient dashboard.
 */
export default function HospitalLocationsSection({ compact = false }: { compact?: boolean }) {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [city] = useCity();

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/hospitals")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        setHospitals(Array.isArray(data) ? data : []);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cityHospitals = useMemo(() => hospitals.filter((h) => inCity(h.location, city)), [hospitals, city]);
  // The chosen hospital, or the first one in the city after a city change.
  const selected = cityHospitals.find((h) => h.id === selectedId) ?? cityHospitals[0] ?? null;

  const mapQuery = selected
    ? `${selected.name}, ${selected.address || selected.location}`
    : `Hospitals in ${city}`;

  return (
    <section className={compact ? "rounded-xl border bg-white p-6" : "bg-white py-20"}>
      <div className={compact ? "" : "mx-auto max-w-7xl px-5 md:px-10"}>
        {compact ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-gray-800">Hospitals in {city}</h2>
              <p className="text-sm text-gray-500">Partner hospitals near you. Pick one to see it on the map.</p>
            </div>
            <CitySelect />
          </div>
        ) : (
          <div className="mb-8 text-center">
            <p className="font-serif text-sm tracking-widest text-[#8fb4c9]">FIND US</p>
            <h2 className="font-serif text-3xl font-extrabold text-gray-800 md:text-[48px]">Hospital Locations</h2>
            <p className="mx-auto mt-2 max-w-2xl font-serif text-gray-500">
              Visit any of our partner hospitals in {city}.
            </p>
            <div className="mt-5 flex justify-center">
              <CitySelect />
            </div>
          </div>
        )}

        {loading ? (
          <MapListSkeleton height={compact ? "h-[300px] md:h-[360px]" : "h-[300px] md:h-[420px]"} />
        ) : (
          <div className="flex flex-col gap-6 md:flex-row md:gap-8">
            <div
              className={`relative w-full overflow-hidden rounded-2xl border border-gray-200 shadow-sm md:w-2/3 ${
                compact ? "h-[300px] md:h-[360px]" : "h-[300px] md:h-[420px]"
              }`}
            >
              <iframe
                key={mapQuery}
                title={`Map: ${mapQuery}`}
                src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
                className="h-full w-full border-0"
                loading="lazy"
              />
            </div>

            <div
              className={`w-full space-y-4 md:w-1/3 md:overflow-y-auto md:pr-2 ${
                compact ? "md:max-h-[360px]" : "md:max-h-[420px]"
              }`}
            >
              {cityHospitals.map((hospital, index) => (
                <button
                  type="button"
                  key={hospital.id}
                  onClick={() => setSelectedId(hospital.id)}
                  className={`block w-full cursor-pointer rounded-2xl border p-5 text-left transition-all duration-200 ${
                    selected?.id === hospital.id ? "border-gray-400 shadow-md" : "border-gray-200 hover:shadow-sm"
                  }`}
                >
                  <div className="mb-2 flex items-center gap-4">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500 text-sm text-white">
                      {index + 1}
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-800">{hospital.name}</h4>
                      {hospital.rating ? <p className="text-sm text-gray-500">⭐ {hospital.rating}</p> : null}
                    </div>
                  </div>
                  <p className="text-sm text-gray-500">📍 {hospital.address || hospital.location}</p>
                  {hospital.phone_number ? (
                    <p className="mt-1 text-sm text-gray-500">📞 {hospital.phone_number}</p>
                  ) : null}
                </button>
              ))}

              {cityHospitals.length === 0 && (
                <p className="text-center text-gray-500">No partner hospitals in {city} yet.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
