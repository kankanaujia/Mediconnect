"use client";

import PasswordInput from "@/components/PasswordInput";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import AuthCard, { inputClass, labelClass, primaryButtonClass } from "@/components/auth/AuthCard";

type Role = "patient" | "doctor" | "hospital" | "admin";

const dashboards: Record<Role, string> = {
  patient: "/patient-dashboard",
  doctor: "/doctor-dashboard",
  hospital: "/hospital",
  admin: "/admin",
};

const roleNames: Record<Role, string> = {
  patient: "Patient",
  doctor: "Doctor",
  hospital: "Hospital staff",
  admin: "Admin",
};

/** One login for every kind of account; the server works out which one it is. */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [choices, setChoices] = useState<Role[]>([]);

  // Already logged in: go straight to the right dashboard.
  useEffect(() => {
    let cancelled = false;
    const next = nextPath();
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((me: { loggedIn: boolean; role?: Role }) => {
        if (!cancelled && me.loggedIn && me.role) router.replace(me.role === "patient" && next ? next : dashboards[me.role]);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [router]);

  const login = async (role?: Role) => {
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password: password.trim(), ...(role ? { role } : {}) }),
    });
    const data = await res.json();
    setLoading(false);

    if (res.status === 409 && Array.isArray(data.roles)) {
      setChoices(data.roles);
      return;
    }
    if (!res.ok) {
      setError(data.error || "Invalid email or password");
      return;
    }

    const signedIn = data.role as Role;
    // The patient and doctor dashboards read the profile saved here.
    localStorage.removeItem("user");
    localStorage.removeItem("doctor");
    localStorage.removeItem("mc_city"); // start from the profile city
    if (signedIn === "patient") localStorage.setItem("user", JSON.stringify(data));
    if (signedIn === "doctor") localStorage.setItem("doctor", JSON.stringify(data));
    const next = nextPath();
    router.push(signedIn === "patient" && next ? next : (dashboards[signedIn] ?? "/"));
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setChoices([]);
    void login();
  };

  return (
    <AuthCard title="Login" subtitle="Patients, doctors, hospitals and admins all log in here">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className={labelClass}>Email address</label>
          <input
            type="email"
            placeholder="your@email.com"
            className={inputClass}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setChoices([]);
            }}
            required
          />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="block text-sm text-gray-600">Password</label>
            <Link href="/forgot-password" className="text-sm text-blue-500 hover:underline">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            placeholder="••••••••"
            className={inputClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        {choices.length > 0 ? (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
            <p className="text-sm text-gray-700">This email has more than one account. Continue as:</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {choices.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => void login(role)}
                  disabled={loading}
                  className="rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-white hover:bg-gray-900"
                >
                  {roleNames[role]}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button type="submit" disabled={loading} className={primaryButtonClass}>
            {loading ? "Logging in..." : "Login"}
          </button>
        )}
      </form>

      <div className="mt-8 rounded-lg border border-gray-200 bg-white p-4 text-center text-sm text-gray-600">
        <p className="font-medium text-gray-800">New to MediConnect?</p>
        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
          <Link href="/patient_Signup" className="text-blue-500 hover:underline">Sign up as patient</Link>
          <Link href="/Doctor_signup" className="text-blue-500 hover:underline">Join as doctor</Link>
          <Link href="/hospital/signup" className="text-blue-500 hover:underline">Register a hospital</Link>
        </div>
      </div>
    </AuthCard>
  );
}

/** Page to open after a patient logs in (?next=/patient-dashboard...), only paths on this site. */
function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "";
}
