"use client";

import Reveal from "@/components/Reveal";
import { HospitalRowsSkeleton } from "@/components/Skeleton";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Building2 } from "lucide-react";
import CitySelect from "@/components/CitySelect";
import { inCity } from "@/lib/cities";
import { hospitalInfo } from "@/lib/hospitalInfo";
import { useCity } from "@/lib/useCity";

type Hospital = {
  id: string;
  name: string;
  location: string;
  address: string | null;
  phone_number: string | null;
};

export default function HospitalsPage() {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [city] = useCity();

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/hospitals")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        setHospitals(Array.isArray(data) ? data : []);
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => hospitals.filter((h) => inCity(h.location, city)), [hospitals, city]);

  return (
    <main className="bg-[#f6f7f9]">
      <section className="mb-24 w-full bg-linear-to-r from-[#dfe8ee] via-[#d6e3ea] to-[#cfdde6] py-36 pt-48 text-center">
        <div className="mx-auto max-w-6xl px-5 text-center">
          <h1 className="font-serif text-6xl leading-tight font-extrabold tracking-tight text-gray-900 md:text-7xl">
            Our Hospital <span className="font-serif text-[#81bfec]">Network</span>
          </h1>

          <p className="mx-auto mt-6 max-w-3xl font-serif text-lg leading-relaxed text-gray-600">
            Explore our partner healthcare facilities in {city}, each committed to providing exceptional
            medical care and services.
          </p>
          <div className="mt-8 flex justify-center">
            <CitySelect />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-28 px-6 pb-24">
        {!loaded ? <HospitalRowsSkeleton /> : null}
        {loaded && visible.length === 0 ? (
          <p className="text-center text-gray-500">No partner hospitals in {city} yet. Try another city.</p>
        ) : null}

        {visible.map((hospital, index) => {
          const isReverse = index % 2 !== 0;
          const info = hospitalInfo(hospital.name);

          return (
            <Reveal key={hospital.id}>
            <div className="group grid items-center gap-14 font-serif md:grid-cols-2">
              <div className={isReverse ? "order-2" : "order-1"}>
                <div className="overflow-hidden rounded-2xl shadow-md">
                  {info.image ? (
                    <Image src={info.image} alt={hospital.name} width={600} height={400} className="card-zoom" />
                  ) : (
                    <div className="card-zoom flex aspect-[3/2] w-full flex-col items-center justify-center gap-3 bg-linear-to-br from-[#dfe8ee] to-[#a8c1d3] p-8 text-center text-gray-700">
                      <Building2 className="h-16 w-16 text-white" />
                      <span className="text-2xl font-bold">{hospital.name}</span>
                      <span className="text-sm">{hospital.location}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className={isReverse ? "order-1" : "order-2"}>
                <h2 className="font-serif text-4xl font-extrabold text-gray-900 md:text-5xl">{hospital.name}</h2>

                <p className="mt-4 max-w-xl font-serif text-lg leading-relaxed text-gray-600">{info.desc}</p>

                <div className="card-lift mt-6 rounded-2xl bg-[#a8c1d3] p-6 text-white shadow-lg backdrop-blur-md">
                  <div className="mb-4 flex items-center gap-3 opacity-90">
                    <span>📍</span>
                    <p className="font-serif">{hospital.address || hospital.location}</p>
                  </div>

                  {hospital.phone_number ? (
                    <div className="mb-4 flex items-center gap-3 opacity-90">
                      <span>📞</span>
                      <p className="font-serif">{hospital.phone_number}</p>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-6 font-medium">
                    <Link href="/Doctors" className="transition hover:opacity-80">
                      👩‍⚕️ See doctors →
                    </Link>
                    {info.website ? (
                      <a
                        href={info.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="transition hover:opacity-80"
                      >
                        🌐 Visit Website →
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
            </Reveal>
          );
        })}
      </section>
    </main>
  );
}
