import { describe, expect, it } from "vitest";
import { cityFromText, inCity, nearestCity } from "@/lib/cities";

describe("cityFromText", () => {
  it("reads plain and messy city text", () => {
    expect(cityFromText("Patiala, Punjab")).toBe("Patiala");
    expect(cityFromText("patiala")).toBe("Patiala");
    expect(cityFromText("Haibowal, LDH")).toBe("Ludhiana");
    expect(cityFromText("New Delhi")).toBe("Delhi");
    expect(cityFromText("Mohali")).toBe("Chandigarh");
  });

  it("maps saved coordinates to the nearest city", () => {
    expect(cityFromText("Lat 30.35460, Lng 76.36909")).toBe("Patiala");
    expect(cityFromText("Lat 28.5672, Lng 77.2100")).toBe("Delhi");
  });

  it("returns empty for unknown places", () => {
    expect(cityFromText("asdf")).toBe("");
    expect(cityFromText("")).toBe("");
  });
});

describe("nearestCity and inCity", () => {
  it("picks the closest served city", () => {
    expect(nearestCity(31.63, 74.87)).toBe("Amritsar");
    expect(nearestCity(30.9, 75.85)).toBe("Ludhiana");
  });

  it("matches hospital locations to the city", () => {
    expect(inCity("Patiala", "Patiala")).toBe(true);
    expect(inCity("Ludhiana", "Patiala")).toBe(false);
    expect(inCity("Anything", "")).toBe(true);
  });
});
