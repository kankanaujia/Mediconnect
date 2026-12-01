"use client";

import { toast, confirmDialog } from "@/lib/toast";
import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import VideoCallButton from "@/components/VideoCallButton";
import { UserRound, X } from "lucide-react";
import { StarInput, Stars } from "@/components/StarRating";
import PrivacyPanel from "@/components/patient/PrivacyPanel";
import CitySelect from "@/components/CitySelect";
import HospitalLocationsSection from "@/components/HospitalLocationsSection";
import { CITY_NAMES, cityFromText, inCity } from "@/lib/cities";
import { resetCityToProfile, useCity } from "@/lib/useCity";
import { supabase } from "@/lib/supabase";
import { launchRazorpayCheckout } from "@/lib/razorpayClient";
import {
  generateSpecialAppointmentTimes,
  type ScheduleEntry,
} from "@/lib/doctorSchedule";

type User = {
  id: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  email: string;
  phone?: string;
  password?: string;
  address?: string;
  location?: string;
  gender?: string;
  date_of_birth?: string;
};

type Hospital = {
  id: string;
  name: string;
  location: string;
};

type Doctor = {
  id: string;
  name: string;
  specialization: string;
  hospital_id: string;
};

type Slot = {
  id: string;
  doctor_id: string;
  date: string;
  duration: number;
  location: string;
};

type Booking = {
  id: string;
  doctor_id: string;
  hospital_id: string;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  doctor_name: string;
  specialization: string;
  hospital_name: string;
  review?: { rating: number; comment: string | null } | null;
  has_prescription?: boolean;
  meta: {
    kind: "daily" | "special";
    status: "booked" | "completed" | "cancelled";
    slotId?: string;
    paymentStatus?: "pending" | "paid" | "failed" | "refunded";
    paymentOrderId?: string;
    paymentId?: string;
    receiptId?: string;
    amount?: number;
    currency?: string;
    notifications?: {
      confirmationSid?: string;
      confirmationStatus?: string;
      lastAttemptAt?: string;
      error?: string | null;
      reminders?: Array<{
        sid: string;
        sendAt: string;
        label: string;
        status?: string;
      }>;
    };
  };
};

const profileInputClassName =
  "w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition focus:border-gray-900";

const emptySlotSelection = {
  hospitalId: "",
  specialization: "",
  doctorId: "",
  reason: "",
};

export default function PatientDashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [city, setCity] = useCity();
  const [mounted, setMounted] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingSlot, setBookingSlot] = useState<string | null>(null);
  const [savingBookingEdit, setSavingBookingEdit] = useState(false);
  const [retryingNotification, setRetryingNotification] = useState<string | null>(null);
  const [cancellingBooking, setCancellingBooking] = useState<string | null>(null);
  const [reviewingBooking, setReviewingBooking] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [availableSlots, setAvailableSlots] = useState<Slot[]>([]);
  const [slotPickerDateFilter, setSlotPickerDateFilter] = useState<string>("all");
  const [editAvailableSlots, setEditAvailableSlots] = useState<Slot[]>([]);
  const [editAvailableTimes, setEditAvailableTimes] = useState<string[]>([]);
  const [slotSelection, setSlotSelection] = useState(emptySlotSelection);
  const [editBookingForm, setEditBookingForm] = useState({
    reason: "",
    slotId: "",
    appointmentDate: "",
    appointmentTime: "",
  });
  const [profileForm, setProfileForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    gender: "",
    date_of_birth: "",
    location: "",
    address: "",
  });
  const router = useRouter();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only render flag
    setMounted(true);
    const storedUser = localStorage.getItem("user");

    // "See daily slots" on a doctor's profile links here with ?slots=<doctor id>.
    const wantedDoctor = new URLSearchParams(window.location.search).get("slots");

    if (!storedUser) {
      router.push(
        wantedDoctor
          ? `/login?next=${encodeURIComponent(`/patient-dashboard?slots=${wantedDoctor}`)}`
          : "/login",
      );
      return;
    }

    const parsedUser = JSON.parse(storedUser) as User;
    if (wantedDoctor) void openSlotsFor(wantedDoctor);
    setUser(parsedUser);
    setProfileForm({
      first_name: parsedUser.first_name || parsedUser.name?.split(" ")[0] || "",
      last_name:
        parsedUser.last_name ||
        parsedUser.name?.split(" ").slice(1).join(" ") ||
        "",
      email: parsedUser.email || "",
      phone: parsedUser.phone || "",
      gender: parsedUser.gender || "",
      date_of_birth: parsedUser.date_of_birth || "",
      location: cityFromText(parsedUser.location) || "",
      address: parsedUser.address || "",
    });
    void loadPatientBookings(parsedUser.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once, after the saved login is read
  }, [router]);

  useEffect(() => {
    if (!showSlotModal) return;

    void loadPickerData();
  }, [showSlotModal]);

  useEffect(() => {
    if (!slotSelection.doctorId) {
      return;
    }

    void loadAvailableSlots(slotSelection.doctorId);
  }, [slotSelection.doctorId]);

  useEffect(() => {
    if (
      !editingBooking ||
      editingBooking.meta.kind !== "special" ||
      !editBookingForm.appointmentDate
    ) {
      return;
    }

    void (async () => {
      const [scheduleRes, bookingsRes] = await Promise.all([
        fetch(`/api/schedules?doctor_id=${editingBooking.doctor_id}`),
        fetch(`/api/bookings?doctor_id=${editingBooking.doctor_id}`),
      ]);

      const [scheduleData, bookingsData] = await Promise.all([
        scheduleRes.json(),
        bookingsRes.json(),
      ]);

      const activeBookings = Array.isArray(bookingsData)
        ? (bookingsData as Booking[]).filter(
            (item) =>
              item.id !== editingBooking.id &&
              item.meta.status === "booked" &&
              item.appointment_date === editBookingForm.appointmentDate,
          )
        : [];

      const blockedTimes = activeBookings.map((item) =>
        item.appointment_time.slice(0, 5),
      );

      setEditAvailableTimes(
        generateSpecialAppointmentTimes(
          (Array.isArray(scheduleData) ? scheduleData : []) as ScheduleEntry[],
          editBookingForm.appointmentDate,
          blockedTimes,
        ),
      );
    })();
  }, [editingBooking, editBookingForm.appointmentDate]);

  const upcomingBookings = bookings.filter((booking) => booking.meta.status === "booked");
  const pastBookings = bookings.filter((booking) => booking.meta.status !== "booked");

  const submitReview = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!reviewingBooking || reviewRating < 1) return;

    setSavingReview(true);
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        booking_id: reviewingBooking.id,
        rating: reviewRating,
        comment: reviewComment,
      }),
    });
    const data = await res.json();
    setSavingReview(false);

    if (!res.ok) {
      toast.error(data.error || "Could not save your review");
      return;
    }

    setBookings((prev) =>
      prev.map((item) =>
        item.id === reviewingBooking.id
          ? { ...item, review: { rating: data.rating, comment: data.comment } }
          : item,
      ),
    );
    setReviewingBooking(null);
  };

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    user?.name ||
    user?.email;

  // Only hospitals (and their doctors) in the city the patient is browsing.
  const cityHospitals = useMemo(
    () => hospitals.filter((hospital) => inCity(hospital.location, city)),
    [hospitals, city],
  );
  const cityHospitalIds = useMemo(
    () => new Set(cityHospitals.map((hospital) => hospital.id)),
    [cityHospitals],
  );

  const filteredDoctors = useMemo(() => {
    return doctors.filter((doctor) => {
      if (!cityHospitalIds.has(doctor.hospital_id)) return false;
      const hospitalMatch = slotSelection.hospitalId
        ? doctor.hospital_id === slotSelection.hospitalId
        : true;
      const specializationMatch = slotSelection.specialization
        ? doctor.specialization === slotSelection.specialization
        : true;

      return hospitalMatch && specializationMatch;
    });
  }, [doctors, cityHospitalIds, slotSelection.hospitalId, slotSelection.specialization]);

  const availableSlotDates = useMemo(() => {
    const dates = new Set(
      availableSlots.map((slot) => new Date(slot.date).toISOString().slice(0, 10)),
    );
    return Array.from(dates).sort();
  }, [availableSlots]);

  const filteredAvailableSlots = useMemo(() => {
    if (slotPickerDateFilter === "all") return availableSlots;
    return availableSlots.filter(
      (slot) => new Date(slot.date).toISOString().slice(0, 10) === slotPickerDateFilter,
    );
  }, [availableSlots, slotPickerDateFilter]);

  const specializations = useMemo(() => {
    const relevantDoctors = doctors.filter((doctor) =>
      slotSelection.hospitalId
        ? doctor.hospital_id === slotSelection.hospitalId
        : cityHospitalIds.has(doctor.hospital_id),
    );
    return [
      ...new Set(relevantDoctors.map((doctor) => doctor.specialization)),
    ].sort();
  }, [doctors, cityHospitalIds, slotSelection.hospitalId]);

  const handleLogout = () => {
    void fetch("/api/auth/logout", { method: "POST" });
    localStorage.removeItem("user");
    router.push("/login");
  };

  async function loadPatientBookings(patientId: string) {
    const res = await fetch(`/api/bookings?patient_id=${patientId}`);
    if (res.status === 401) {
      handleLogout();
      return;
    }
    const data = await res.json();
    setBookings(Array.isArray(data) ? data : []);
  };

  async function loadPickerData() {
    const [hospitalResult, doctorResult] = await Promise.all([
      fetch("/api/hospitals").then((res) => res.json()).then((data) => ({ data: Array.isArray(data) ? data : [] })),
      supabase
        .from("doctors")
        .select("id, name, specialization, hospital_id")
        .eq("approved", true)
        .order("name"),
    ]);

    const loadedHospitals = (hospitalResult.data as Hospital[]) ?? [];
    const loadedDoctors = (doctorResult.data as Doctor[]) ?? [];
    setHospitals(loadedHospitals);
    setDoctors(loadedDoctors);
    return { loadedHospitals, loadedDoctors };
  };

  // Opens the daily-slot picker with one doctor already chosen (and their city).
  async function openSlotsFor(doctorId: string) {
    const { loadedHospitals, loadedDoctors } = await loadPickerData();
    const doctor = loadedDoctors.find((d) => d.id === doctorId);
    window.history.replaceState(null, "", "/patient-dashboard");
    if (!doctor) return;
    const hospital = loadedHospitals.find((h) => h.id === doctor.hospital_id);
    const doctorCity = cityFromText(hospital?.location);
    if (doctorCity) setCity(doctorCity);
    setSlotPickerDateFilter("all");
    setSlotSelection({
      hospitalId: doctor.hospital_id,
      specialization: doctor.specialization,
      doctorId: doctor.id,
      reason: "",
    });
    setShowSlotModal(true);
  }

  async function loadAvailableSlots(doctorId: string) {
    setLoadingSlots(true);

    const [slotsRes, bookingsRes] = await Promise.all([
      fetch(`/api/slots?doctor_id=${doctorId}`),
      fetch(`/api/bookings?doctor_id=${doctorId}`),
    ]);

    const [slotsData, bookingsData] = await Promise.all([
      slotsRes.json(),
      bookingsRes.json(),
    ]);

    const activeBookings = Array.isArray(bookingsData)
      ? (bookingsData as Booking[]).filter(
          (booking) => booking.meta.status === "booked",
        )
      : [];

    const nextSlots = Array.isArray(slotsData)
      ? (slotsData as Slot[]).filter((slot) => {
          const slotDate = new Date(slot.date);
          const slotDateText = slotDate.toISOString().slice(0, 10);
          const slotTimeText = slotDate.toTimeString().slice(0, 5);

          const alreadyBooked = activeBookings.some((booking) => {
            if (booking.meta.slotId) {
              return booking.meta.slotId === slot.id;
            }

            return (
              booking.appointment_date === slotDateText &&
              booking.appointment_time.slice(0, 5) === slotTimeText
            );
          });

          return !alreadyBooked && slotDate.getTime() >= Date.now();
        })
      : [];

    setAvailableSlots(nextSlots);
    setLoadingSlots(false);
  };

  const handleProfileChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleProfileSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const nextUser = {
      ...user,
      ...profileForm,
      name: `${profileForm.first_name} ${profileForm.last_name}`.trim(),
    } as User;

    if (!user?.id || user.id === "demo-patient") {
      setUser(nextUser);
      localStorage.setItem("user", JSON.stringify(nextUser));
      setShowProfile(false);
      return;
    }

    setSavingProfile(true);

    const res = await fetch("/api/patients", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: user.id,
        ...profileForm,
      }),
    });

    const data = await res.json();
    setSavingProfile(false);

    if (!res.ok) {
      toast.error(data.error || "Failed to update profile");
      return;
    }

    setUser(data);
    localStorage.setItem("user", JSON.stringify(data));
    resetCityToProfile(); // browse the newly saved city
    setShowProfile(false);
  };

  const handleBookDailySlot = async (slot: Slot) => {
    if (!user) return;

    setBookingSlot(slot.id);
    const doctor = doctors.find((item) => item.id === slot.doctor_id);

    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        patient_id: user.id,
        doctor_id: slot.doctor_id,
        hospital_id: doctor?.hospital_id,
        appointment_date: new Date(slot.date).toISOString().slice(0, 10),
        appointment_time: new Date(slot.date).toTimeString().slice(0, 5),
        reason: slotSelection.reason,
        kind: "daily",
        slot_id: slot.id,
      }),
    });

    const data = await res.json();
    setBookingSlot(null);

    if (!res.ok) {
      toast.error(data.error || "Failed to book slot");
      return;
    }

    setBookings((prev) => [data, ...prev]);
    setAvailableSlots((prev) => prev.filter((item) => item.id !== slot.id));
    setShowSlotModal(false);
    setSlotSelection(emptySlotSelection);
    setAvailableSlots([]);

    try {
      await handlePayForBooking(data.id);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Payment was not completed.",
      );
    }
  };

  const handlePayForBooking = async (bookingId: string) => {
    if (!user) return;

    await launchRazorpayCheckout({
      bookingId,
      patientName: displayName || "Patient",
      patientEmail: user.email,
      patientPhone: user.phone || "",
      onSuccess: async () => {
        await loadPatientBookings(user.id);
      },
    });
  };

  const openEditBooking = async (booking: Booking) => {
    setEditingBooking(booking);
    setEditBookingForm({
      reason: booking.reason || "",
      slotId: booking.meta.slotId || "",
      appointmentDate: booking.appointment_date,
      appointmentTime: booking.appointment_time.slice(0, 5),
    });

    if (booking.meta.kind === "daily") {
      const [slotsRes, bookingsRes] = await Promise.all([
        fetch(`/api/slots?doctor_id=${booking.doctor_id}`),
        fetch(`/api/bookings?doctor_id=${booking.doctor_id}`),
      ]);

      const [slotsData, bookingsData] = await Promise.all([
        slotsRes.json(),
        bookingsRes.json(),
      ]);

      const activeBookings = Array.isArray(bookingsData)
        ? (bookingsData as Booking[]).filter(
            (item) =>
              item.id !== booking.id && item.meta.status === "booked",
          )
        : [];

      const nextSlots = Array.isArray(slotsData)
        ? (slotsData as Slot[]).filter((slot) => {
            const slotDate = new Date(slot.date);
            const slotDateText = slotDate.toISOString().slice(0, 10);
            const slotTimeText = slotDate.toTimeString().slice(0, 5);

            const alreadyBooked = activeBookings.some((item) => {
              if (item.meta.slotId) {
                return item.meta.slotId === slot.id;
              }

              return (
                item.appointment_date === slotDateText &&
                item.appointment_time.slice(0, 5) === slotTimeText
              );
            });

            return (
              (!alreadyBooked || slot.id === booking.meta.slotId) &&
              slotDate.getTime() >= Date.now()
            );
          })
        : [];

      setEditAvailableSlots(nextSlots);
      setEditAvailableTimes([]);
      return;
    }

    const [scheduleRes, bookingsRes] = await Promise.all([
      fetch(`/api/schedules?doctor_id=${booking.doctor_id}`),
      fetch(`/api/bookings?doctor_id=${booking.doctor_id}`),
    ]);

    const [scheduleData, bookingsData] = await Promise.all([
      scheduleRes.json(),
      bookingsRes.json(),
    ]);

    const activeBookings = Array.isArray(bookingsData)
      ? (bookingsData as Booking[]).filter(
          (item) =>
            item.id !== booking.id &&
            item.meta.status === "booked" &&
            item.appointment_date === booking.appointment_date,
        )
      : [];

    const blockedTimes = activeBookings.map((item) =>
      item.appointment_time.slice(0, 5),
    );

    setEditAvailableTimes(
      generateSpecialAppointmentTimes(
        (Array.isArray(scheduleData) ? scheduleData : []) as ScheduleEntry[],
        booking.appointment_date,
        blockedTimes,
      ),
    );
    setEditAvailableSlots([]);
  };

  const handleSaveBookingEdit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!editingBooking || !user) {
      return;
    }

    setSavingBookingEdit(true);

    let payload: Record<string, unknown> = {
      id: editingBooking.id,
      reason: editBookingForm.reason,
    };

    if (editingBooking.meta.kind === "daily") {
      const selectedSlot = editAvailableSlots.find(
        (slot) => slot.id === editBookingForm.slotId,
      );

      if (!selectedSlot) {
        setSavingBookingEdit(false);
        toast.error("Select a valid daily slot.");
        return;
      }

      payload = {
        ...payload,
        appointment_date: new Date(selectedSlot.date).toISOString().slice(0, 10),
        appointment_time: new Date(selectedSlot.date).toTimeString().slice(0, 5),
        meta: {
          slotId: selectedSlot.id,
        },
      };
    } else {
      payload = {
        ...payload,
        appointment_date: editBookingForm.appointmentDate,
        appointment_time: editBookingForm.appointmentTime,
      };
    }

    const res = await fetch("/api/bookings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    setSavingBookingEdit(false);

    if (!res.ok) {
      toast.error(data.error || "Failed to update booking");
      return;
    }

    setBookings((prev) =>
      prev.map((booking) => (booking.id === data.id ? data : booking)),
    );
    setEditingBooking(null);
    setEditAvailableSlots([]);
    setEditAvailableTimes([]);
  };

  const handleCancelBooking = async (booking: Booking) => {
    const paid = booking.meta.paymentStatus === "paid";
    const confirmed = await confirmDialog(
      paid
        ? "Cancel this appointment? Your payment will be refunded in full."
        : "Cancel this appointment?",
    );
    if (!confirmed) return;

    setCancellingBooking(booking.id);
    const res = await fetch(`/api/bookings/${booking.id}/cancel`, { method: "POST" });
    const data = await res.json();
    setCancellingBooking(null);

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

    if (data.refunded) {
      toast.success(
        "Appointment cancelled. Your refund has been started and usually reaches your account in 5-7 working days.",
      );
    }
  };

  const handleRetryNotification = async (bookingId: string) => {
    setRetryingNotification(bookingId);
    const res = await fetch(`/api/bookings/${bookingId}/notify`, {
      method: "POST",
    });
    const data = await res.json();
    setRetryingNotification(null);

    if (!res.ok) {
      toast.error(data.error || "Failed to send booking SMS.");
      return;
    }

    if (user) {
      await loadPatientBookings(user.id);
    }

    if (data.notificationError) {
      toast.error(`Notification retry finished with an issue: ${data.notificationError}`);
      return;
    }

    toast.success("Booking SMS notification sent or queued successfully.");
  };

  if (!mounted || !user) return null;

  return (
    <div className="relative min-h-screen bg-[#f6f9fc] px-4 pb-16 pt-24 sm:px-6 md:px-20 md:pt-28">
      <div className="mb-12 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold text-gray-800">Dashboard</h1>
          <p className="mt-2 text-gray-500">Welcome {displayName}<br/>
          

          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <CitySelect />
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            className="flex flex-col items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 shadow-sm transition hover:shadow-md"
          >
            {user.gender === "Male" || user.gender === "Female" ? (
              // eslint-disable-next-line @next/next/no-img-element -- small static avatar
              <img
                src={user.gender === "Female" ? "/images/avatars/patient-female.png" : "/images/avatars/patient-male.png"}
                alt=""
                width={56}
                height={56}
                className="h-14 w-14 rounded-full shadow-sm"
              />
            ) : (
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-gray-300 text-gray-700">
                <UserRound className="h-7 w-7" />
              </span>
            )}
            <span className="max-w-140px truncate text-sm font-medium text-gray-700">
              {displayName}
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <div className="rounded-xl border bg-[#eaf3fb] p-6">
            <h2 className="mb-4 text-xl font-semibold text-gray-800">
              Booked Slot
            </h2>

            <div className="space-y-4">
              {upcomingBookings.length === 0 ? (
                <div className="rounded-lg border bg-white p-5">
                  <p className="text-sm text-gray-600">
                    No upcoming appointments. Use quick actions to book one.
                  </p>
                </div>
              ) : (
                upcomingBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="rounded-lg border bg-white p-5"
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div>
                        <h3 className="font-semibold text-gray-800">
                          {booking.doctor_name}
                        </h3>
                        <p className="mt-1 text-sm text-gray-500">
                          {booking.specialization} • {booking.hospital_name}
                        </p>
                        <p className="mt-2 text-sm text-gray-600">
                          {booking.appointment_date} at{" "}
                          {booking.appointment_time.slice(0, 5)}
                        </p>
                        {booking.reason ? (
                          <p className="mt-1 text-sm text-gray-600">
                            Reason: {booking.reason}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-col items-start gap-2 md:items-end">
                        <span className="rounded-full bg-blue-100 px-3 py-1 text-xs text-blue-700">
                          {booking.meta.kind === "special"
                            ? "Special Appointment"
                            : "Regular (Daily) Slot"}
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-xs ${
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
                          className={`rounded-full px-3 py-1 text-xs ${
                            booking.meta.paymentStatus === "paid"
                              ? "bg-emerald-100 text-emerald-700"
                              : booking.meta.paymentStatus === "refunded"
                                ? "bg-blue-100 text-blue-700"
                                : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {booking.meta.paymentStatus === "paid"
                            ? "Payment Paid"
                            : booking.meta.paymentStatus === "refunded"
                              ? "Refunded"
                              : booking.meta.status === "cancelled"
                                ? "Not Paid"
                                : "Payment Pending"}
                        </span>
                        <div className="flex flex-wrap gap-2 md:justify-end">
                          {booking.meta.status === "booked" ? (
                          <>
                          <button
                            type="button"
                            onClick={() => void openEditBooking(booking)}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-medium text-gray-700"
                          >
                            Edit
                          </button>
                          {booking.meta.paymentStatus !== "paid" ? (
                            <button
                              type="button"
                              onClick={() =>
                                void handlePayForBooking(booking.id)
                              }
                              className="rounded-lg bg-black px-4 py-2 text-xs font-medium text-white"
                            >
                              Pay Now
                            </button>
                          ) : null}

                          </>
                          ) : null}

                          {booking.meta.status === "booked" && booking.meta.paymentStatus === "paid" ? (
                            <VideoCallButton
                              bookingId={booking.id}
                              date={booking.appointment_date}
                              time={booking.appointment_time}
                            />
                          ) : null}

                          {booking.meta.paymentStatus === "paid" ||
                          booking.meta.paymentStatus === "refunded" ? (
                            <a
                              href={`/api/bookings/${booking.id}/receipt`}
                              className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-medium text-gray-700"
                            >
                              Download Receipt
                            </a>
                          ) : null}
                          {booking.has_prescription ? (
                            <a
                              href={`/api/bookings/${booking.id}/prescription?format=pdf`}
                              className="rounded-lg border border-indigo-300 px-4 py-2 text-xs font-medium text-indigo-700"
                            >
                              Download Prescription
                            </a>
                          ) : null}
                          {booking.meta.status === "booked" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleRetryNotification(booking.id)}
                                disabled={retryingNotification === booking.id}
                                className="rounded-lg border border-blue-300 px-4 py-2 text-xs font-medium text-blue-700"
                              >
                                {retryingNotification === booking.id
                                  ? "Sending..."
                                  : "Send SMS"}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCancelBooking(booking)}
                                disabled={cancellingBooking === booking.id}
                                className="rounded-lg border border-red-300 px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                {cancellingBooking === booking.id
                                  ? "Cancelling..."
                                  : "Cancel"}
                              </button>
                            </>
                          ) : null}
                        </div>
                        {booking.meta.notifications?.error ? (
                          booking.meta.notifications.error.includes("phone number is missing") ? (
                            <p className="max-w-xs text-xs text-gray-500">
                              Add your phone number in your profile to get SMS updates.
                            </p>
                          ) : (
                            <p className="max-w-xs text-xs text-rose-600">
                              SMS could not be sent. You still get updates by email.
                            </p>
                          )
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border bg-[#eaf3fb] p-6">
            <h2 className="mb-4 text-xl font-semibold text-gray-800">
              Appointment History
            </h2>

            {pastBookings.length === 0 ? (
              <div className="rounded-lg border bg-white p-5">
                <p className="text-sm text-gray-600">
                  Completed and cancelled appointments will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pastBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="flex flex-col gap-3 rounded-lg border bg-white p-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <p className="font-semibold text-gray-800">{booking.doctor_name}</p>
                      <p className="text-sm text-gray-500">
                        {booking.specialization} • {booking.hospital_name}
                      </p>
                      <p className="text-sm text-gray-600">
                        {booking.appointment_date} at {booking.appointment_time.slice(0, 5)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 md:justify-end">
                      <span
                        className={`rounded-full px-3 py-1 text-xs ${
                          booking.meta.status === "completed"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {booking.meta.status === "completed" ? "Completed" : "Cancelled"}
                      </span>
                      {booking.meta.paymentStatus === "refunded" ? (
                        <span className="rounded-full bg-blue-100 px-3 py-1 text-xs text-blue-700">
                          Refunded
                        </span>
                      ) : null}
                      {booking.meta.paymentStatus === "paid" ||
                      booking.meta.paymentStatus === "refunded" ? (
                        <a
                          href={`/api/bookings/${booking.id}/receipt`}
                          className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700"
                        >
                          Receipt
                        </a>
                      ) : null}
                      {booking.has_prescription ? (
                        <a
                          href={`/api/bookings/${booking.id}/prescription?format=pdf`}
                          className="rounded-lg border border-indigo-300 px-3 py-1.5 text-xs font-medium text-indigo-700"
                        >
                          Prescription
                        </a>
                      ) : null}
                      {booking.meta.status === "completed" ? (
                        booking.review ? (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                            Your rating <Stars value={booking.review.rating} size={14} />
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewRating(0);
                              setReviewComment("");
                              setReviewingBooking(booking);
                            }}
                            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-600"
                          >
                            Rate doctor
                          </button>
                        )
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {reviewingBooking ? (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                <form
                  onSubmit={submitReview}
                  className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Rate {reviewingBooking.doctor_name}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {reviewingBooking.appointment_date} • {reviewingBooking.hospital_name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReviewingBooking(null)}
                      className="rounded-full p-1 text-gray-500 hover:bg-gray-100"
                      aria-label="Close"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <StarInput value={reviewRating} onChange={setReviewRating} />
                  <textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    rows={3}
                    maxLength={1000}
                    placeholder="How was your visit? (optional)"
                    className="w-full rounded-lg border border-gray-300 p-3 text-sm text-gray-700 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={reviewRating < 1 || savingReview}
                    className="w-full rounded-lg bg-gray-900 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                  >
                    {savingReview ? "Saving..." : "Submit review"}
                  </button>
                </form>
              </div>
            ) : null}
          </div>
          <PrivacyPanel />
        </div>

        <div className="space-y-8">
          <div className="rounded-xl border bg-[#eaf3fb] p-6">
            <h2 className="mb-4 text-xl font-semibold text-gray-800">
              Quick Actions
            </h2>

            <div className="space-y-4">
              <button
                onClick={() => router.push("/book-appointment")}
                className="w-full rounded-lg border bg-white text-gray-800 p-4 text-left transition cursor-pointer hover:shadow"
              >
                Book Special Appointment
              </button>

              <button
                onClick={() => {
                  setSlotPickerDateFilter("all");
                  setShowSlotModal(true);
                }}
                className="w-full rounded-lg border bg-white p-4 text-gray-800 text-left transition cursor-pointer hover:shadow"
              >
                View Slots
              </button>

              <button
                onClick={() => router.push("/Hospitals")}
                className="w-full rounded-lg border bg-white p-4 text-gray-800 text-left transition cursor-pointer hover:shadow"
              >
                Find Hospitals
              </button>
            </div>
          </div>

          <div className="rounded-xl border bg-[#eaf3fb] p-6">
            <h2 className="mb-4 text-xl font-semibold text-gray-800">Stats</h2>

            <div className="space-y-3 text-sm text-gray-700">
              <p>
                Active Bookings:{" "}
                <b>
                  {
                    bookings.filter(
                      (booking) => booking.meta.status === "booked",
                    ).length
                  }
                </b>
              </p>
              <p>
                Completed:{" "}
                <b>
                  {
                    bookings.filter(
                      (booking) => booking.meta.status === "completed",
                    ).length
                  }
                </b>
              </p>
              <p>
                Doctors Consulted:{" "}
                <b>
                  {new Set(bookings.map((booking) => booking.doctor_name)).size}
                </b>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-10">
        <HospitalLocationsSection compact />
      </div>

      {showProfile && (
        <div className="absolute inset-0 z-30 flex items-start justify-center bg-black/30 px-4 py-24 backdrop-blur-[2px]">
          <div className="w-full max-w-2xl rounded-[28px] bg-white p-6 shadow-[0_30px_80px_rgba(15,23,42,0.25)] sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-gray-900">
                  Your Profile
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                  Review and update your details without leaving the dashboard.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowProfile(false)}
                className="rounded-full border border-gray-200 p-2 text-gray-600 transition hover:bg-gray-100"
                aria-label="Close profile"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleProfileSave} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <ProfileField label="First Name">
                  <input
                    type="text"
                    name="first_name"
                    value={profileForm.first_name}
                    onChange={handleProfileChange}
                    required
                    className={profileInputClassName}
                  />
                </ProfileField>

                <ProfileField label="Last Name">
                  <input
                    type="text"
                    name="last_name"
                    value={profileForm.last_name}
                    onChange={handleProfileChange}
                    required
                    className={profileInputClassName}
                  />
                </ProfileField>

                <ProfileField label="Email">
                  <input
                    type="email"
                    name="email"
                    value={profileForm.email}
                    onChange={handleProfileChange}
                    required
                    className={profileInputClassName}
                  />
                </ProfileField>

                <ProfileField label="Phone Number">
                  <input
                    type="tel"
                    name="phone"
                    value={profileForm.phone}
                    onChange={handleProfileChange}
                    required
                    className={profileInputClassName}
                  />
                </ProfileField>

                <ProfileField label="Date of Birth">
                  <input
                    type="date"
                    name="date_of_birth"
                    value={profileForm.date_of_birth}
                    onChange={handleProfileChange}
                    required
                    className={profileInputClassName}
                  />
                </ProfileField>

                <ProfileField label="Gender">
                  <select
                    name="gender"
                    value={profileForm.gender}
                    onChange={handleProfileChange}
                    required
                    className={profileInputClassName}
                  >
                    <option value="">Select Gender</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </ProfileField>
              </div>

              <ProfileField label="City">
                <select
                  name="location"
                  value={profileForm.location}
                  onChange={handleProfileChange}
                  required
                  className={profileInputClassName}
                >
                  <option value="">Select your city</option>
                  {CITY_NAMES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </ProfileField>

              <ProfileField label="Address">
                <textarea
                  name="address"
                  value={profileForm.address}
                  onChange={handleProfileChange}
                  required
                  rows={4}
                  className={`${profileInputClassName} resize-none`}
                />
              </ProfileField>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-2xl bg-black px-6 py-3 text-sm font-medium text-white transition hover:bg-[#171717] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSlotModal && (
        <div className="absolute inset-0 z-30 flex items-start justify-center bg-black/30 px-4 py-24 pd-10 backdrop-blur-[2px]c text-gray-700">
          <div className="w-full max-w-4xl rounded-[28px] bg-white p-6 shadow-[0_30px_80px_rgba(15,23,42,0.25)] sm:p-8 text-gray-700">
            <div className="mb-6 flex items-start justify-between gap-4 text-gray-700">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-gray-900">
                  View Available Slots
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                  Select a hospital, specialist, and doctor to book an available
                  daily slot.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowSlotModal(false);
                  setSlotSelection(emptySlotSelection);
                  setAvailableSlots([]);
                  setSlotPickerDateFilter("all");
                }}
                className="rounded-full border border-gray-200 p-2 text-gray-600 transition hover:bg-gray-100"
                aria-label="Close slot selector"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <select
                value={slotSelection.hospitalId}
                onChange={(e) => {
                  setSlotSelection({
                    hospitalId: e.target.value,
                    specialization: "",
                    doctorId: "",
                    reason: slotSelection.reason,
                  });
                  setAvailableSlots([]);
                  setSlotPickerDateFilter("all");
                }}
                className="rounded-2xl border border-gray-200 p-4"
              >
                <option value="">
                  {cityHospitals.length ? `Select Hospital in ${city}` : `No hospitals in ${city} yet`}
                </option>
                {cityHospitals.map((hospital) => (
                  <option key={hospital.id} value={hospital.id}>
                    {hospital.name}
                  </option>
                ))}
              </select>

              <select
                value={slotSelection.specialization}
                onChange={(e) => {
                  setSlotSelection((prev) => ({
                    ...prev,
                    specialization: e.target.value,
                    doctorId: "",
                  }));
                  setAvailableSlots([]);
                  setSlotPickerDateFilter("all");
                }}
                className="rounded-2xl border border-gray-200 p-4"
              >
                <option value="">Select Specialist</option>
                {specializations.map((specialization) => (
                  <option key={specialization} value={specialization}>
                    {specialization}
                  </option>
                ))}
              </select>

              <select
                value={slotSelection.doctorId}
                onChange={(e) => {
                  setSlotSelection((prev) => ({
                    ...prev,
                    doctorId: e.target.value,
                  }));
                  if (!e.target.value) {
                    setAvailableSlots([]);
                  }
                  setSlotPickerDateFilter("all");
                }}
                className="rounded-2xl border border-gray-200 p-4"
              >
                <option value="">Select Doctor</option>
                {filteredDoctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Filter by date
                </p>
                <select
                  value={slotPickerDateFilter}
                  onChange={(e) => setSlotPickerDateFilter(e.target.value)}
                  disabled={availableSlotDates.length === 0}
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-800 disabled:opacity-60"
                >
                  <option value="all">All dates</option>
                  {availableSlotDates.map((date) => {
                    const dayLabel = new Date(`${date}T00:00:00`).toLocaleDateString(
                      undefined,
                      { weekday: "long" },
                    );
                    return (
                      <option key={date} value={date}>
                        {dayLabel} • {date}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <textarea
              value={slotSelection.reason}
              onChange={(e) =>
                setSlotSelection((prev) => ({
                  ...prev,
                  reason: e.target.value,
                }))
              }
              placeholder="Reason for visit"
              className="mt-4 min-h-88px w-full rounded-2xl border border-gray-200 p-4"
            />

            <div className="mt-6 space-y-4">
              {loadingSlots ? (
                <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
                  Loading available slots...
                </p>
              ) : availableSlots.length === 0 ? (
                <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
                  Sorry, No Slots available.
                </p>
              ) : (
                (() => {
                  const grouped = filteredAvailableSlots.reduce(
                    (acc, slot) => {
                      const date = new Date(slot.date).toISOString().slice(0, 10);
                      (acc[date] ??= []).push(slot);
                      return acc;
                    },
                    {} as Record<string, Slot[]>,
                  );

                  const dates = Object.keys(grouped).sort();

                  return dates.map((date) => (
                    <div key={date} className="space-y-3">
                      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                        <p className="text-sm font-semibold text-gray-900">
                          {new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
                            weekday: "long",
                          })}{" "}
                          • {date}
                        </p>
                      </div>

                      {grouped[date]
                        .slice()
                        .sort(
                          (a, b) =>
                            new Date(a.date).getTime() - new Date(b.date).getTime(),
                        )
                        .map((slot) => (
                          <div
                            key={slot.id}
                            className="flex flex-col justify-between gap-4 rounded-xl border border-gray-200 p-5 md:flex-row md:items-center"
                          >
                            <div>
                              <p className="font-medium text-gray-900">
                                {new Date(slot.date).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </p>
                              <p className="text-sm text-gray-500">
                                {slot.duration} min • {slot.location}
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={bookingSlot === slot.id}
                              onClick={() => void handleBookDailySlot(slot)}
                              className="rounded-xl bg-black px-5 py-3 text-sm font-medium text-white transition hover:bg-[#161616] disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              {bookingSlot === slot.id ? "Booking..." : "Book This Slot"}
                            </button>
                          </div>
                        ))}
                    </div>
                  ));
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {editingBooking && (
        <div className="absolute inset-0 z-30 flex items-start justify-center bg-black/30 px-4 py-10 backdrop-blur-[2px]">
          <div className="w-full max-w-3xl rounded-[28px] bg-white p-6 shadow-[0_30px_80px_rgba(15,23,42,0.25)] sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-gray-900">
                  Edit Booking
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                  Update your booking details and keep your dashboard record in sync.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingBooking(null);
                  setEditAvailableSlots([]);
                  setEditAvailableTimes([]);
                }}
                className="rounded-full border border-gray-200 p-2 text-gray-600 transition hover:bg-gray-100"
                aria-label="Close booking editor"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBookingEdit} className="space-y-5">
              <div className="rounded-2xl bg-gray-50 p-4 text-sm text-gray-600">
                <p>
                  {editingBooking.doctor_name} • {editingBooking.hospital_name}
                </p>
                <p className="mt-1">
                  Booking type:{" "}
                  {editingBooking.meta.kind === "special"
                    ? "Special Appointment"
                    : "Daily Slot"}
                </p>
              </div>

              {editingBooking.meta.kind === "daily" ? (
                <ProfileField label="Choose Another Daily Slot">
                  <select
                    value={editBookingForm.slotId}
                    onChange={(e) =>
                      setEditBookingForm((prev) => ({
                        ...prev,
                        slotId: e.target.value,
                      }))
                    }
                    className={profileInputClassName}
                    required
                  >
                    <option value="">Select Slot</option>
                    {editAvailableSlots.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {new Date(slot.date).toLocaleDateString()} at{" "}
                        {new Date(slot.date).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        • {slot.location}
                      </option>
                    ))}
                  </select>
                </ProfileField>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  <ProfileField label="Appointment Date">
                    <input
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      value={editBookingForm.appointmentDate}
                      onChange={(e) =>
                        setEditBookingForm((prev) => ({
                          ...prev,
                          appointmentDate: e.target.value,
                        }))
                      }
                      className={profileInputClassName}
                      required
                    />
                  </ProfileField>

                  <ProfileField label="Appointment Time">
                    <select
                      value={editBookingForm.appointmentTime}
                      onChange={(e) =>
                        setEditBookingForm((prev) => ({
                          ...prev,
                          appointmentTime: e.target.value,
                        }))
                      }
                      className={profileInputClassName}
                      required
                    >
                      <option value="">Select Time</option>
                      {editAvailableTimes.map((time) => (
                        <option key={time} value={time}>
                          {time}
                        </option>
                      ))}
                    </select>
                  </ProfileField>
                </div>
              )}

              <ProfileField label="Reason">
                <textarea
                  value={editBookingForm.reason}
                  onChange={(e) =>
                    setEditBookingForm((prev) => ({
                      ...prev,
                      reason: e.target.value,
                    }))
                  }
                  rows={4}
                  className={`${profileInputClassName} resize-none`}
                />
              </ProfileField>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingBooking(null);
                    setEditAvailableSlots([]);
                    setEditAvailableTimes([]);
                  }}
                  className="rounded-2xl border border-gray-300 px-6 py-3 text-sm font-medium text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBookingEdit}
                  className="rounded-2xl bg-black px-6 py-3 text-sm font-medium text-white transition hover:bg-[#171717] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {savingBookingEdit ? "Saving..." : "Save Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}
