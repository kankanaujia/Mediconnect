import Link from "next/link";
import { Building2, Stethoscope, UserRound } from "lucide-react";

export const metadata = { title: "Sign up | MediConnect" };

const options = [
  {
    href: "/patient_Signup",
    title: "I am a patient",
    text: "Find doctors, book and pay for appointments, and keep your prescriptions.",
    Icon: UserRound,
  },
  {
    href: "/Doctor_signup",
    title: "I am a doctor",
    text: "Join your hospital on MediConnect. Your hospital approves your account.",
    Icon: Stethoscope,
  },
  {
    href: "/hospital/signup",
    title: "I represent a hospital",
    text: "Register your hospital, approve your doctors and see all bookings.",
    Icon: Building2,
  },
];

/** Lets a new user pick which kind of account to create. */
export default function SignupChooserPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f9fafb] px-6">
      <div className="w-full max-w-3xl pt-24 pb-12">
        <h1 className="text-center text-3xl font-bold text-gray-800">Create your account</h1>
        <p className="mt-2 text-center text-gray-500">Choose who you are. You can log in from the same page later.</p>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {options.map(({ href, title, text, Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:border-gray-400 hover:shadow-md"
            >
              <Icon className="h-8 w-8 text-cyan-600" />
              <span className="text-lg font-semibold text-gray-800">{title}</span>
              <span className="text-sm text-gray-500">{text}</span>
            </Link>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-gray-500">
          Already have an account?{" "}
          <Link href="/login" className="text-blue-500 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
