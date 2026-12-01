"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import MonthCalendar from "@/components/doctor/MonthCalendar";

/**
 * Pop-up with a doctor's month calendar, for hospital staff and the admin.
 * The calendar API includes patient names for them (their own doctors only for hospitals).
 */
export default function DoctorScheduleDialog({
  doctor,
  onClose,
}: {
  doctor: { id: string; name: string; specialization?: string } | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!doctor) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doctor, onClose]);

  if (!doctor) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-black/40 px-4 py-10 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-title"
        className="w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="schedule-title" className="text-xl font-semibold text-gray-900">
              {doctor.name}&apos;s schedule
            </h2>
            <p className="text-sm text-gray-500">
              {doctor.specialization ? `${doctor.specialization} · ` : ""}Last 3 months and the month ahead. Click a day
              for its timetable.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-gray-200 p-2 text-gray-600 hover:bg-gray-100"
            aria-label="Close schedule"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <MonthCalendar doctorId={doctor.id} />
      </div>
    </div>
  );
}
