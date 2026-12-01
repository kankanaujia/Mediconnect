"use client";

import { toast, confirmDialog } from "@/lib/toast";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ChangeEvent,
} from "react";
import { useRouter } from "next/navigation";
import VideoCallButton from "@/components/VideoCallButton";
import PrescriptionEditor from "@/components/PrescriptionEditor";
import LeavePanel from "@/components/doctor/LeavePanel";
import { PencilLine, Trash2 } from "lucide-react";
import {
  dayOptions,
  sortSchedules,
  type ScheduleCategory,
  type ScheduleEntry,
} from "@/lib/doctorSchedule";
import { supabase } from "@/lib/supabase";
import WeekCalendar from "@/components/doctor/WeekCalendar";
import MonthCalendar from "@/components/doctor/MonthCalendar";
import RequestsList, { type DoctorRequest } from "@/components/panel/RequestsList";

type Slot = {
  id: string;
  doctor_id: string;
  date: string;
  duration: number;
  location: string;
};

type Booking = {
  id: string;
  patient_id: string;
  doctor_id: string;
  hospital_id: string;
  hospital_name?: string;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  meta: {
    kind: "daily" | "special";
    status: "booked" | "completed" | "cancelled";
    slotId?: string;
    paymentStatus?: "pending" | "paid" | "failed" | "refunded";
  };
  patient_name: string;
  has_prescription?: boolean;
};

type DoctorUser = {
  id: string;
  name: string;
  email: string;
  specialization?: string;
  hospital_id?: string;
  hospital_name?: string;
};

const scheduleCategories: ScheduleCategory[] = [
  "Daily Slot 1",
  "Daily Slot 2",
  "Daily Slot 3",
  "Hospital Round",
  "Patient Visitation",
  "Special Appointment",
  "Other",
];

const emptyScheduleForm = {
  dayOfWeek: "1",
  title: "Daily Slot" as ScheduleCategory,
  startTime: "09:00",
  endTime: "09:20",
  notes: "",
};

export default function DoctorDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<DoctorUser | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([]);
  const [slotDateFilter, setSlotDateFilter] = useState<string>("all");
  const [scheduleDayFilter, setScheduleDayFilter] = useState<string>("all");
  const [editingSlot, setEditingSlot] = useState<Slot | null>(null);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [showProfile, setShowProfile] = useState(false);
  const [bookingView, setBookingView] = useState<"list" | "week">("list");
  const [showPastBookings, setShowPastBookings] = useState(false);
  // Page-load time; slots before it are history and not offered again.
  const [loadedAt] = useState(() => Date.now());
  const [requests, setRequests] = useState<DoctorRequest[]>([]);
  const [requestNotice, setRequestNotice] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    phone: "",
    qualifications: "",
    experience_years: "",
    consultation_fee: "",
    image_url: "",
    bio: "",
  });
  const [slotForm, setSlotForm] = useState({
    date: "",
    duration: "20",
    location: "",
  });
  const [scheduleForm, setScheduleForm] = useState(emptyScheduleForm);


  async function loadHospitalName(doctor: DoctorUser) {
    if (!doctor.hospital_id) return;

    const { data, error } = await supabase
      .from("hospitals")
      .select("name")
      .eq("id", doctor.hospital_id)
      .single();

    if (error || !data?.name) {
      console.error("Error loading hospital name:", error);
      return;
    }

    const updatedDoctor = {
      ...doctor,
      hospital_name: data.name,
    };

    setUser(updatedDoctor);
    localStorage.setItem("doctor", JSON.stringify(updatedDoctor));
  };

  async function loadDoctorData(doctorId: string) {
    setLoading(true);

    try {
      const [slotsRes, bookingsRes, schedulesRes] = await Promise.all([
        fetch(`/api/slots?doctor_id=${doctorId}`),
        fetch(`/api/bookings?doctor_id=${doctorId}`),
        fetch(`/api/schedules?doctor_id=${doctorId}`),
      ]);

      if (bookingsRes.status === 401) {
        // Saved login has expired: clear it and go back to the login page.
        localStorage.removeItem("doctor");
        router.push("/login");
        return;
      }

      const [slotsData, bookingsData, schedulesData] = await Promise.all([
        slotsRes.json(),
        bookingsRes.json(),
        schedulesRes.json(),
      ]);

      void loadRequests();
      setSlots(Array.isArray(slotsData) ? slotsData : []);
      setBookings(Array.isArray(bookingsData) ? bookingsData : []);
      setSchedules(
        Array.isArray(schedulesData) ? sortSchedules(schedulesData) : [],
      );
    } catch (error) {
      console.error("Error loading doctor data:", error);
    } finally {
      setLoading(false);
    }
  };

  const activeBookings = useMemo(
    () => bookings.filter((booking) => booking.meta.status === "booked"),
    [bookings],
  );

  // Upcoming bookings first; completed and cancelled ones only on request, newest first.
  const pastBookingCount = useMemo(
    () => bookings.filter((booking) => booking.meta.status !== "booked").length,
    [bookings],
  );
  const listedBookings = useMemo(() => {
    const upcoming = bookings.filter((booking) => booking.meta.status === "booked");
    if (!showPastBookings) return upcoming;
    const past = bookings
      .filter((booking) => booking.meta.status !== "booked")
      .sort((a, b) =>
        `${b.appointment_date}${b.appointment_time}`.localeCompare(`${a.appointment_date}${a.appointment_time}`),
      );
    return [...upcoming, ...past];
  }, [bookings, showPastBookings]);

  const isSlotBooked = useCallback((slot: Slot) =>
    activeBookings.some((booking) => {
      if (booking.meta.slotId) {
        return booking.meta.slotId === slot.id;
      }

      const slotDate = new Date(slot.date);
      const dateText = slotDate.toISOString().slice(0, 10);
      const timeText = slotDate.toTimeString().slice(0, 5);
      return (
        booking.appointment_date === dateText &&
        booking.appointment_time.slice(0, 5) === timeText
      );
    }), [activeBookings]);

  const availableSlots = useMemo(
    () => slots.filter((slot) => !isSlotBooked(slot) && new Date(slot.date).getTime() >= loadedAt),
    [slots, isSlotBooked, loadedAt],
  );

  const availableSlotDates = useMemo(() => {
    const dates = new Set(
      availableSlots.map((slot) => new Date(slot.date).toISOString().slice(0, 10)),
    );
    return Array.from(dates).sort();
  }, [availableSlots]);

  const filteredAvailableSlots = useMemo(() => {
    if (slotDateFilter === "all") return availableSlots;
    return availableSlots.filter(
      (slot) => new Date(slot.date).toISOString().slice(0, 10) === slotDateFilter,
    );
  }, [availableSlots, slotDateFilter]);

  const filteredSchedules = useMemo(() => {
    if (scheduleDayFilter === "all") return schedules;
    const day = Number(scheduleDayFilter);
    if (Number.isNaN(day)) return schedules;
    return schedules.filter((entry) => Number(entry.dayOfWeek) === day);
  }, [schedules, scheduleDayFilter]);

  // Slot and schedule changes are requests the hospital approves.
  async function loadRequests() {
    const res = await fetch("/api/doctor-requests");
    if (!res.ok) return;
    const data = await res.json();
    setRequests(Array.isArray(data) ? data : []);
  }

  const onRequestSent = (data: { message?: string }) => {
    setRequestNotice(
      data.message ?? "Sent to your hospital for approval. It will apply once approved.",
    );
    void loadRequests();
  };

  const withdrawRequest = async (id: string) => {
    const res = await fetch(`/api/doctor-requests/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || "Could not withdraw the request");
    await loadRequests();
  };

  const slotLabel = (id: string) => {
    const slot = slots.find((item) => item.id === id);
    return slot ? `${slot.date.replace("T", " ").slice(0, 16)}${slot.location ? `, ${slot.location}` : ""}` : "";
  };

  useEffect(() => {
    const storedUser = localStorage.getItem("doctor");

    if (!storedUser) {
      router.push("/login");
      return;
    }

    const parsed = JSON.parse(storedUser) as DoctorUser;
    // Restoring the saved login from localStorage on mount is a one-off sync
    // from an external store, which is what this effect is for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(parsed);
    void loadHospitalName(parsed);
    void loadDoctorData(parsed.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once, after the saved login is read
  }, [router]);

  const openProfile = async () => {
    setShowProfile(true);
    const res = await fetch("/api/doctors/me");
    if (!res.ok) return;
    const data = await res.json();
    setProfileForm({
      phone: data.phone ?? "",
      qualifications: data.qualifications ?? "",
      experience_years: data.experience_years?.toString() ?? "",
      consultation_fee: data.consultation_fee?.toString() ?? "",
      image_url: data.image_url ?? "",
      bio: data.bio ?? "",
    });
  };

  const saveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await fetch("/api/doctors/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profileForm),
    });
    const data = await res.json();
    setSavingProfile(false);
    if (!res.ok) {
      toast.error(data.error || "Could not save your profile");
      return;
    }
    setShowProfile(false);
  };

  const handleCreateSlot = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!user) return;

    const res = await fetch("/api/slots", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        doctor_id: user.id,
        date: slotForm.date,
        duration: Number(slotForm.duration),
        location: slotForm.location,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      toast.error(data.error || "Failed to create slot");
      return;
    }

    if (res.status === 202) {
      onRequestSent(data);
      setSlotForm({ date: "", duration: "20", location: "" });
      return;
    }

    setSlots((prev) => [...prev, data]);
    setSlotForm({ date: "", duration: "20", location: "" });
  };

  const handleDeleteSlot = async (id: string) => {
    const res = await fetch("/api/slots", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id, label: slotLabel(id) }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Could not send the request");
      return;
    }

    if (res.status === 202) {
      onRequestSent(await res.json());
      return;
    }

    setSlots((prev) => prev.filter((slot) => slot.id !== id));
  };

  const handleUpdateSlot = async () => {
    if (!editingSlot) return;

    const res = await fetch("/api/slots", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(editingSlot),
    });

    const data = await res.json();

    if (!res.ok) {
      toast.error(data.error || "Failed to update slot");
      return;
    }

    if (res.status === 202) {
      onRequestSent(data);
      setEditingSlot(null);
      return;
    }

    setSlots((prev) => prev.map((slot) => (slot.id === data.id ? data : slot)));
    setEditingSlot(null);
  };

  const handleScheduleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setScheduleForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveSchedule = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!user) return;

    const payload = {
      doctor_id: user.id,
      dayOfWeek: Number(scheduleForm.dayOfWeek),
      title: scheduleForm.title,
      startTime: scheduleForm.startTime,
      endTime: scheduleForm.endTime,
      notes: scheduleForm.notes,
    };

    const res = await fetch("/api/schedules", {
      method: editingScheduleId ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        editingScheduleId ? { id: editingScheduleId, ...payload } : payload,
      ),
    });

    const data = await res.json();

    if (!res.ok) {
      toast.error(data.error || "Failed to save schedule");
      return;
    }

    if (res.status === 202) {
      onRequestSent(data);
      setEditingScheduleId(null);
      setScheduleForm(emptyScheduleForm);
      return;
    }

    setSchedules((prev) => {
      const next = editingScheduleId
        ? prev.map((entry) => (entry.id === data.id ? data : entry))
        : [...prev, data];

      return sortSchedules(next);
    });

    setEditingScheduleId(null);
    setScheduleForm(emptyScheduleForm);
  };

  const handleEditSchedule = (entry: ScheduleEntry) => {
    setEditingScheduleId(entry.id ?? null);
    setScheduleForm({
      dayOfWeek: String(entry.dayOfWeek),
      title: entry.title,
      startTime: entry.startTime,
      endTime: entry.endTime,
      notes: entry.notes || "",
    });
  };

  const handleDeleteSchedule = async (id: string) => {
    const entry = schedules.find((item) => item.id === id);
    const label = entry
      ? `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][Number(entry.dayOfWeek)]} ${entry.startTime}-${entry.endTime} ${entry.title}`
      : "";
    const res = await fetch("/api/schedules", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id, label }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Could not send the request");
      return;
    }

    if (res.status === 202) {
      onRequestSent(await res.json());
      return;
    }

    setSchedules((prev) => prev.filter((entry) => entry.id !== id));
  };

  const handleCancelBooking = async (booking: Booking) => {
    const paid = booking.meta.paymentStatus === "paid";
    const confirmed = await confirmDialog(
      paid
        ? `Cancel ${booking.patient_name}'s appointment? Their payment will be refunded in full.`
        : `Cancel ${booking.patient_name}'s appointment?`,
    );
    if (!confirmed) return;

    const res = await fetch(`/api/bookings/${booking.id}/cancel`, { method: "POST" });
    const data = await res.json();

    if (!res.ok) {
      toast.error(data.error || "Failed to cancel the appointment");
      return;
    }

    setBookings((prev) =>
      prev.map((item) =>
        item.id === booking.id
          ? {
              ...item,
              meta: {
                ...item.meta,
                status: "cancelled",
                paymentStatus: data.refunded ? "refunded" : item.meta.paymentStatus,
              },
            }
          : item,
      ),
    );
    void loadDoctorData(booking.doctor_id);
  };

  const handleMarkCompleted = async (bookingId: string) => {
    const res = await fetch("/api/bookings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: bookingId,
        status: "completed",
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      toast.error(data.error || "Failed to update booking");
      return;
    }

    setBookings((prev) =>
      prev.map((booking) => (booking.id === data.id ? data : booking)),
    );
  };

  // 🔥 AUTO GENERATE WEEKLY SCHEDULE (1-hour blocks)
  const autoGenerateWeeklySchedule = async () => {
    if (!user) return;

    const autoTitles: ScheduleCategory[] = [
      "Daily Slot 1",
      "Daily Slot 2",
      "Daily Slot 3",
      "Hospital Round",
      "Patient Visitation",
      "Special Appointment",
      "Other",
    ];

    const dayStartHour = 9;

    const newSchedules = Array.from({ length: 7 }).flatMap((_, day) =>
      autoTitles.map((title, index) => {
        const hour = dayStartHour + index;
        return {
          doctor_id: user.id,
          dayOfWeek: day,
          title,
          startTime: `${String(hour).padStart(2, "0")}:00`,
          endTime: `${String(hour + 1).padStart(2, "0")}:00`,
          notes: "Auto-generated",
        };
      }),
    );

    const existing = new Set(
      schedules.map(
        (s) => `${Number(s.dayOfWeek)}-${s.startTime}-${s.endTime}`
      ),
    );

    const filtered = newSchedules.filter(
      (s) => !existing.has(`${s.dayOfWeek}-${s.startTime}-${s.endTime}`),
    );

    if (filtered.length === 0) {
      toast.info("Schedule already exists");
      return;
    }

    const res = await fetch("/api/schedules/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schedules: filtered }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      toast.error(err?.error || "Failed to auto-generate schedules");
      return;
    }

    if (res.status === 202) {
      onRequestSent(await res.json());
      return;
    }

    await loadDoctorData(user.id);
  };

  // 🔥 GENERATE SLOTS FROM SCHEDULE (NEXT 7 DAYS)
  const generateSlotsFromSchedule = async () => {
    if (!user || schedules.length === 0) {
      toast.info("No schedule found");
      return;
    }

    try {
      const today = new Date();
      const newSlots: { doctor_id: string; date: string; duration: number; location: string }[] = [];

      for (let i = 0; i < 7; i++) {
        const current = new Date();
        current.setDate(today.getDate() + i);

        const daySchedules = schedules.filter(
          (s) => Number(s.dayOfWeek) === current.getDay()
        );

        for (const sch of daySchedules) {
          const start = new Date(current);
          const end = new Date(current);

          const [sh, sm] = sch.startTime.split(":");
          const [eh, em] = sch.endTime.split(":");

          start.setHours(+sh, +sm, 0);
          end.setHours(+eh, +em, 0);

          while (start < end) {
            const slotTime = new Date(start);

            // ✅ skip only past slots correctly
            if (slotTime > new Date()) {
              newSlots.push({
                doctor_id: user.id,
                date: `${slotTime.getFullYear()}-${String(slotTime.getMonth() + 1).padStart(2, "0")}-${String(slotTime.getDate()).padStart(2, "0")}T${String(slotTime.getHours()).padStart(2, "0")}:${String(slotTime.getMinutes()).padStart(2, "0")}:00`,
                duration: 60,
                location: "Clinic",
              });
            }

            start.setMinutes(start.getMinutes() + 60);
          }
        }
      }

      // ✅ remove duplicates
      const existing = new Set(slots.map((s) => s.date.slice(0, 16)));
      const filtered = newSlots.filter((s) => !existing.has(s.date.slice(0, 16)));

      if (filtered.length === 0) {
        toast.info("No new slots generated (already exists)");
        return;
      }

      const res = await fetch("/api/slots/bulk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ slots: filtered }),
      });

      if (!res.ok) {
        const err = await res.json();
        toast.error(err?.error || "Failed to insert slots");
        return;
      }

      if (res.status === 202) {
        onRequestSent(await res.json());
        return;
      }

      toast.success(`${filtered.length} slots generated successfully`);

      await loadDoctorData(user.id);
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong");
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-24 sm:px-6 lg:px-24">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-gray-800">Doctor Dashboard</h1>
          <p className="mt-2 text-xl font-medium text-gray-700">
            Welcome, {user.name || user.email.split('@')[0]}
          </p>
          {(user.specialization || user.hospital_name) && (
            <p className="mt-1 flex items-center gap-2 text-sm text-gray-500 font-medium">
              {user.specialization && <span>{user.specialization}</span>}
              {user.specialization && user.hospital_name && (
                <span className="text-gray-300">|</span>
              )}
              {user.hospital_name && <span>{user.hospital_name}</span>}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => void openProfile()}
            className="rounded-lg border border-gray-300 bg-white px-5 py-2 text-gray-700 hover:bg-gray-50 transition-colors"
          >
            My public profile
          </button>
        </div>
      </div>

      {showProfile ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <form
            onSubmit={saveProfile}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">My public profile</h3>
                <p className="text-sm text-gray-500">Patients see this on your profile page.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowProfile(false)}
                className="text-gray-500 hover:text-gray-800"
              >
                ✕
              </button>
            </div>
            {(
              [
                ["qualifications", "Qualifications", "text", "MBBS, MD (Cardiology)"],
                ["experience_years", "Experience (years)", "number", ""],
                ["consultation_fee", "Consultation fee (₹)", "number", ""],
                ["phone", "Phone", "tel", ""],
                ["image_url", "Photo URL", "url", "https://..."],
              ] as const
            ).map(([key, label, type, placeholder]) => (
              <label key={key} className="block text-sm text-gray-600">
                {label}
                <input
                  type={type}
                  min={type === "number" ? 0 : undefined}
                  placeholder={placeholder}
                  value={profileForm[key]}
                  onChange={(e) =>
                    setProfileForm((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-800"
                />
              </label>
            ))}
            <label className="block text-sm text-gray-600">
              About you
              <textarea
                rows={4}
                value={profileForm.bio}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, bio: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-800"
              />
            </label>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={savingProfile}
                className="flex-1 rounded-lg bg-gray-900 py-2.5 text-sm font-medium text-white disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save profile"}
              </button>
              {user?.id ? (
                <a
                  href={`/Doctors/${user.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700"
                >
                  View
                </a>
              ) : null}
            </div>
          </form>
        </div>
      ) : null}

      <div className="mb-10 grid grid-cols-2 gap-4 font-serif text-gray-800 md:grid-cols-4">
        {[
          { label: "Daily Slots", value: slots.length },
          { label: "Available", value: availableSlots.length },
          { label: "Booked", value: activeBookings.length },
          {
            label: "Completed",
            value: bookings.filter((b) => b.meta.status === "completed").length,
          },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">{item.label}</p>
            <h2 className="mt-1 text-2xl font-bold">{item.value}</h2>
          </div>
        ))}
      </div>

      {requestNotice ? (
        <div className="mb-6 flex items-start justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{requestNotice}</span>
          <button onClick={() => setRequestNotice("")} className="text-emerald-700" aria-label="Dismiss">
            ✕
          </button>
        </div>
      ) : null}

      {user?.id ? (
        <section className="mb-8 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-1 text-xl font-semibold text-gray-900 sm:text-2xl">My Schedule</h2>
          <p className="mb-4 text-sm text-gray-500">
            Every booking and slot for the last 3 months and the month ahead. Click a day for its timetable.
          </p>
          <MonthCalendar doctorId={user.id} />
        </section>
      ) : null}

      <section className="mb-8 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-gray-900 sm:text-2xl">My Requests</h2>
          <span className="text-sm text-gray-500">
            {requests.filter((r) => r.status === "pending").length} waiting for the hospital
          </span>
        </div>
        <p className="mb-4 text-sm text-gray-500">
          Your hospital approves changes to your slots and weekly schedule. A change shows up below once it is approved.
        </p>
        <RequestsList requests={requests.slice(0, 8)} mode="doctor" onWithdraw={withdrawRequest} />
      </section>

      <div className="grid gap-8 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="min-w-0 space-y-8">
          <section className="rounded-2xl bg-blue-50 p-6 text-gray-800 shadow-sm">
            <h2 className="mb-4 text-2xl font-semibold">Daily Slots</h2>

            <form
              onSubmit={handleCreateSlot}
              className="grid gap-4 md:grid-cols-3"
            >
              <input
                type="datetime-local"
                min={new Date().toISOString().slice(0, 16)}
                value={slotForm.date}
                onChange={(e) =>
                  setSlotForm((prev) => ({ ...prev, date: e.target.value }))
                }
                className="rounded-lg border p-3"
                required
              />

              <input
                type="number"
                min="10"
                step="10"
                value={slotForm.duration}
                onChange={(e) =>
                  setSlotForm((prev) => ({ ...prev, duration: e.target.value }))
                }
                className="rounded-lg border p-3"
                required
              />

              <input
                type="text"
                placeholder="Hospital or room location"
                value={slotForm.location}
                onChange={(e) =>
                  setSlotForm((prev) => ({ ...prev, location: e.target.value }))
                }
                className="rounded-lg border p-3"
                required
              />

              <button className="col-span-full rounded-lg bg-gray-800 py-3 text-white hover:bg-black transition-colors">
                Create Daily Slot
              </button>
            </form>

            <div className="mt-6 space-y-4">
              {loading ? (
                <p className="text-sm text-gray-500 animate-pulse">Loading slots...</p>
              ) : availableSlots.length === 0 ? (
                <p className="rounded-xl bg-white p-4 text-sm text-gray-500 shadow-sm">
                  No open daily slots yet.
                </p>
              ) : (
                <>
                  <div className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
                    <p className="text-sm font-medium text-gray-700">
                      Filter by date
                    </p>
                    <select
                      value={slotDateFilter}
                      onChange={(e) => setSlotDateFilter(e.target.value)}
                      className="rounded-lg border bg-white p-2 text-sm text-gray-700"
                    >
                      <option value="all">All dates</option>
                      {availableSlotDates.map((date) => (
                        <option key={date} value={date}>
                          {date}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredAvailableSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-col justify-between gap-4 rounded-xl bg-white p-5 shadow-sm md:flex-row md:items-center"
                  >
                    <div>
                      <p className="text-gray-700 font-medium">
                        {new Date(slot.date).toLocaleDateString()} at{" "}
                        {new Date(slot.date).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                      <p className="text-sm text-gray-500">
                        {slot.duration} min • {slot.location}
                      </p>
                    </div>

                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setEditingSlot(slot)}
                        className="rounded-lg bg-blue-100 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-200 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSlot(slot.id)}
                        className="rounded-lg bg-red-100 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-200 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  ))}
                </>
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-semibold text-gray-900">
                Booked Appointments
              </h2>
              <div className="flex rounded-lg border p-0.5 text-sm">
                {(["list", "week"] as const).map((view) => (
                  <button
                    key={view}
                    type="button"
                    onClick={() => setBookingView(view)}
                    className={`rounded-md px-3 py-1 capitalize ${
                      bookingView === view ? "bg-gray-900 text-white" : "text-gray-600"
                    }`}
                  >
                    {view === "week" ? "Calendar" : "List"}
                  </button>
                ))}
              </div>
            </div>

            {bookingView === "week" ? <WeekCalendar bookings={bookings} /> : null}

            <div className={bookingView === "week" ? "hidden" : "space-y-4"}>
              {listedBookings.length === 0 ? (
                <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
                  No upcoming bookings.
                </p>
              ) : (
                listedBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="rounded-xl border border-gray-200 p-5 hover:border-gray-300 transition-colors"
                  >
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div className="space-y-1">
                        <p className="text-lg font-semibold text-gray-900">
                          {booking.patient_name}
                        </p>
                        <p className="text-sm text-gray-500 font-medium">
                          {booking.hospital_name || "Hospital"} •{" "}
                          {booking.meta.kind === "special"
                            ? "Special Appointment"
                            : "Daily Slot"}
                        </p>
                        <p className="text-sm text-gray-600">
                          {booking.appointment_date} at{" "}
                          {booking.appointment_time.slice(0, 5)}
                        </p>
                        {booking.reason ? (
                          <p className="text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded-md">
                            <span className="font-medium text-gray-700">Reason:</span> {booking.reason}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-col items-start gap-3 md:items-end">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            booking.meta.status === "completed"
                              ? "bg-emerald-100 text-emerald-700"
                              : booking.meta.status === "cancelled"
                                ? "bg-gray-200 text-gray-600"
                                : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {booking.meta.status === "completed"
                            ? "Completed"
                            : booking.meta.status === "cancelled"
                              ? "Cancelled"
                              : "Booked"}
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            booking.meta.paymentStatus === "paid"
                              ? "bg-blue-100 text-blue-700"
                              : booking.meta.paymentStatus === "refunded"
                                ? "bg-gray-200 text-gray-600"
                                : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {booking.meta.paymentStatus === "paid"
                            ? "Payment Paid"
                            : booking.meta.paymentStatus === "refunded"
                              ? "Refunded"
                              : "Payment Pending"}
                        </span>

                        {booking.meta.status === "booked" ? (
                          <div className="flex flex-wrap gap-2 md:justify-end">
                            {booking.meta.paymentStatus === "paid" ? (
                              <VideoCallButton
                                bookingId={booking.id}
                                date={booking.appointment_date}
                                time={booking.appointment_time}
                              />
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void handleMarkCompleted(booking.id)}
                              className="rounded-lg bg-gray-900 px-4 py-2 text-sm text-white hover:bg-black transition-colors"
                            >
                              Mark Completed
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCancelBooking(booking)}
                              className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : null}
                        {booking.meta.status !== "cancelled" && user ? (
                          <PrescriptionEditor
                            bookingId={booking.id}
                            patientName={booking.patient_name}
                            hasPrescription={Boolean(booking.has_prescription)}
                            onSaved={() => void loadDoctorData(user.id)}
                          />
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
              )}
              {pastBookingCount ? (
                <button
                  type="button"
                  onClick={() => setShowPastBookings((v) => !v)}
                  className="w-full rounded-xl border border-dashed py-2 text-sm text-gray-600 hover:bg-gray-50"
                >
                  {showPastBookings ? "Hide past appointments" : `Show past appointments (${pastBookingCount})`}
                </button>
              ) : null}
            </div>
          </section>
        </div>

        <LeavePanel />

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-2xl font-semibold text-gray-900">
            Daily Schedule - Time Table
          </h2>
          <p className="mb-5 text-sm text-gray-500">
            Manage the order of daily slots, rounds, patient visitation, and
            special appointments.
          </p>

          <div className="mb-4 flex flex-col xl:flex-row gap-3">
            <button
              type="button"
              onClick={autoGenerateWeeklySchedule}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              Auto Generate Schedule
            </button>

            <button
              type="button"
              onClick={generateSlotsFromSchedule}
              className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors"
            >
              Generate Slots
            </button>
          </div>

         

          <form
            onSubmit={handleSaveSchedule}
            className="space-y-4 rounded-xl bg-gray-50 p-4 text-gray-600"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <select
                name="dayOfWeek"
                value={scheduleForm.dayOfWeek}
                onChange={handleScheduleChange}
                className="rounded-lg border bg-white p-3"
              >
                {dayOptions.map((day, index) => (
                  <option key={day} value={index}>
                    {day}
                  </option>
                ))}
              </select>

              <select
                name="title"
                value={scheduleForm.title}
                onChange={handleScheduleChange}
                className="rounded-lg border bg-white p-3"
              >
                {scheduleCategories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <input
                type="time"
                name="startTime"
                value={scheduleForm.startTime}
                onChange={handleScheduleChange}
                className="rounded-lg border bg-white p-3"
                required
              />
              <input
                type="time"
                name="endTime"
                value={scheduleForm.endTime}
                onChange={handleScheduleChange}
                className="rounded-lg border bg-white p-3"
                required
              />
            </div>

            <textarea
              name="notes"
              value={scheduleForm.notes}
              onChange={handleScheduleChange}
              placeholder="Notes for hospital staff"
              className="min-h-[88px] w-full rounded-lg border bg-white p-3 resize-y"
            />
<div className="flex gap-3">
              <button
                type="submit"
                className="rounded-lg bg-gray-900 px-4 py-2 text-sm text-white hover:bg-black transition-colors"
              >
                {editingScheduleId ? "Update Schedule" : "Add Schedule Item"}
              </button>

              {editingScheduleId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingScheduleId(null);
                    setScheduleForm(emptyScheduleForm);
                  }}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>

                
              ) : null}
            </div>
<div className="mb-4 rounded-xl bg-gray-50 p-4">
            <label className="flex flex-col gap-2 text-sm font-medium text-gray-700">
              Filter schedule by day
              <select
                value={scheduleDayFilter}
                onChange={(e) => setScheduleDayFilter(e.target.value)}
                className="rounded-lg border bg-white p-3 text-gray-700"
              >
                <option value="all">All days</option>
                {dayOptions.map((day, index) => (
                  <option key={day} value={index}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
          </div>

            
          </form>

          <div className="mt-6 space-y-3">
            {filteredSchedules.length === 0 ? (
              <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
                No schedule items for the selected day.
              </p>
            ) : (
              filteredSchedules.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-gray-200 p-4 hover:border-gray-300 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-gray-900">
                        {entry.title}
                      </p>
                      <p className="text-sm font-medium text-blue-600 mt-1">
                        {dayOptions[entry.dayOfWeek]} • {entry.startTime} -{" "}
                        {entry.endTime}
                      </p>
                      {entry.notes ? (
                        <p className="mt-2 text-sm text-gray-600 bg-gray-50 p-2 rounded-md">
                          {entry.notes}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditSchedule(entry)}
                        className="rounded-lg bg-blue-100 p-2 text-blue-600 hover:bg-blue-200 transition-colors"
                        aria-label="Edit schedule"
                      >
                        <PencilLine className="h-4 w-4" />
                      </button>
                      {entry.id ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteSchedule(entry.id!)}
                          className="rounded-lg bg-red-100 p-2 text-red-600 hover:bg-red-200 transition-colors"
                          aria-label="Delete schedule"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
      

      {editingSlot ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-xl font-semibold text-gray-900">Edit Slot</h3>

            <input
              type="datetime-local"
              value={editingSlot.date}
              onChange={(e) =>
                setEditingSlot((prev) =>
                  prev ? { ...prev, date: e.target.value } : prev,
                )
              }
              className="w-full rounded-lg border p-3 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />

            <input
              type="number"
              min="10"
              step="10"
              value={editingSlot.duration}
              onChange={(e) =>
                setEditingSlot((prev) =>
                  prev ? { ...prev, duration: Number(e.target.value) } : prev,
                )
              }
              className="w-full rounded-lg border p-3 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />

            <input
              type="text"
              value={editingSlot.location}
              onChange={(e) =>
                setEditingSlot((prev) =>
                  prev ? { ...prev, location: e.target.value } : prev,
                )
              }
              className="w-full rounded-lg border p-3 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleUpdateSlot()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
