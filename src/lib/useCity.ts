"use client";

import { useCallback, useSyncExternalStore } from "react";
import { cityFromText, CITY_NAMES, DEFAULT_CITY } from "@/lib/cities";

const KEY = "mc_city";
const EVENT = "mc-city-change";

/** City from the logged-in patient's saved profile (localStorage "user"), if any. */
export function profileCity() {
  try {
    const user = JSON.parse(localStorage.getItem("user") ?? "null") as { location?: string } | null;
    return cityFromText(user?.location);
  } catch {
    return "";
  }
}

function readCity() {
  const saved = localStorage.getItem(KEY) ?? "";
  if (CITY_NAMES.includes(saved)) return saved;
  return profileCity() || DEFAULT_CITY;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * The city the user is browsing. Starts as the patient's profile city (or Patiala),
 * can be changed from any city dropdown, and stays in sync across the app.
 */
export function useCity() {
  const city = useSyncExternalStore(subscribe, readCity, () => DEFAULT_CITY);

  const setCity = useCallback((next: string) => {
    localStorage.setItem(KEY, next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [city, setCity] as const;
}

/** Makes the profile city the browsing city again (after login or a profile change). */
export function resetCityToProfile() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}
