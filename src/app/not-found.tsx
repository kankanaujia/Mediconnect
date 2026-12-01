import Link from "next/link";
import { Stethoscope } from "lucide-react";

export const metadata = { title: "Page not found" };

/** Shown for any address that does not exist. */
export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-6 pb-16 pt-32">
      <div className="max-w-md text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-cyan-50">
          <Stethoscope className="h-8 w-8 text-cyan-600" />
        </span>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-600">Error 404</p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-gray-900">Page not found</h1>
        <p className="mt-3 text-gray-500">
          The page you are looking for has moved or never existed. Let&apos;s get you back to care.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-black">
            Go home
          </Link>
          <Link
            href="/Doctors"
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Find a doctor
          </Link>
        </div>
      </div>
    </div>
  );
}
