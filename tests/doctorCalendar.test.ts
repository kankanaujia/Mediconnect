import { describe, expect, it } from "vitest";
import { addMonths, calendarWindow, mondayIndex, monthDays } from "@/lib/doctorCalendar";

describe("doctor calendar dates", () => {
  it("moves across year ends", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -3)).toBe("2025-10");
  });

  it("covers the last 3 months and the next one", () => {
    const now = Date.parse("2026-12-02T06:00:00Z");
    expect(calendarWindow(now)).toEqual({ first: "2026-09", current: "2026-12", last: "2027-01" });
  });

  it("lists every day of a month", () => {
    expect(monthDays("2026-02")).toHaveLength(28);
    expect(monthDays("2028-02")).toHaveLength(29);
    expect(monthDays("2026-10")[0]).toBe("2026-10-01");
  });

  it("starts weeks on Monday", () => {
    expect(mondayIndex("2026-10-05")).toBe(0); // Monday
    expect(mondayIndex("2026-10-04")).toBe(6); // Sunday
  });
});
