"use client";

import { MapPin } from "lucide-react";
import { CITY_NAMES } from "@/lib/cities";
import { useCity } from "@/lib/useCity";

/** Dropdown that changes the city the whole app is showing. */
export default function CitySelect({ className = "" }: { className?: string }) {
  const [city, setCity] = useCity();

  return (
    <label
      className={`inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 shadow-sm ${className}`}
    >
      <MapPin className="h-4 w-4 text-cyan-600" />
      <span className="text-gray-500">City</span>
      <select
        aria-label="City"
        value={city}
        onChange={(e) => setCity(e.target.value)}
        className="bg-transparent font-medium text-gray-900 outline-none"
      >
        {CITY_NAMES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </label>
  );
}
