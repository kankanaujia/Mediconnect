/** Cities MediConnect currently serves, with their centre point (for "use my location"). */
export const CITIES = [
  { name: "Patiala", lat: 30.3398, lng: 76.3869 },
  { name: "Chandigarh", lat: 30.7333, lng: 76.7794 },
  { name: "Ludhiana", lat: 30.901, lng: 75.8573 },
  { name: "Amritsar", lat: 31.634, lng: 74.8723 },
  { name: "Delhi", lat: 28.6139, lng: 77.209 },
] as const;

export type CityName = (typeof CITIES)[number]["name"];

export const CITY_NAMES: string[] = CITIES.map((c) => c.name);
export const DEFAULT_CITY: CityName = "Patiala";

const ALIASES: Record<string, CityName> = {
  ldh: "Ludhiana",
  "new delhi": "Delhi",
  ncr: "Delhi",
  chd: "Chandigarh",
  mohali: "Chandigarh",
  panchkula: "Chandigarh",
  asr: "Amritsar",
};

/** Nearest served city to a point, in straight-line distance. */
export function nearestCity(lat: number, lng: number): CityName {
  let best: CityName = DEFAULT_CITY;
  let bestDist = Infinity;
  for (const c of CITIES) {
    const d = (c.lat - lat) ** 2 + (c.lng - lng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = c.name;
    }
  }
  return best;
}

/**
 * Turns whatever a profile holds ("Patiala, Punjab", "LDH", "Lat 30.35, Lng 76.36")
 * into one of the served cities, or "" when it cannot tell.
 */
export function cityFromText(value: string | null | undefined): CityName | "" {
  const text = (value ?? "").trim().toLowerCase();
  if (!text) return "";

  const coords = text.match(/lat\s*(-?\d+(?:\.\d+)?)\s*,\s*lng\s*(-?\d+(?:\.\d+)?)/);
  if (coords) return nearestCity(Number(coords[1]), Number(coords[2]));

  for (const c of CITIES) {
    if (text.includes(c.name.toLowerCase())) return c.name;
  }
  for (const [alias, city] of Object.entries(ALIASES)) {
    if (new RegExp(`\\b${alias}\\b`).test(text)) return city;
  }
  return "";
}

/** True when a hospital's location belongs to the city. */
export function inCity(location: string | null | undefined, city: string) {
  if (!city) return true;
  return cityFromText(location) === city || (location ?? "").trim().toLowerCase() === city.toLowerCase();
}
