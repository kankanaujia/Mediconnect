"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Phone, Mail, MapPin, ShieldCheck } from "lucide-react";
import { CITY_NAMES } from "@/lib/cities";
import { useCity } from "@/lib/useCity";

export default function Footer() {
  const router = useRouter();
  const [, setCity] = useCity();

  // Opens the Hospitals page for the chosen city.
  const openCity = (name: string) => {
    setCity(name);
    router.push("/Hospitals");
  };

  return (
    <footer className="relative bg-linear-to-b from-gray-900 to-gray-800 pt-14 md:pt-20 px-5 md:px-10">
      
      {/* Overlay blur for glass feel */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent)] pointer-events-none" />

      <div className="relative max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1.1fr_0.8fr_1.5fr] gap-6">

        {/* Column 1 */}
        <div className="backdrop-blur-lg bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="text-xl font-serif font-semibold text-white mb-4">
             <span className="text-cyan-400">MEDI</span>
        <span
          className="text-white font-serif"
        >
          CONNECT
        </span>
          </h3>
          <p className="text-gray-300 text-sm font-serif leading-relaxed">
            Your centralized platform for accessing quality healthcare across Punjab and Delhi.
          </p>
          <div className="mt-5 border-t border-white/10 pt-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-serif text-gray-300 transition hover:border-white/40 hover:text-white"
            >
              <ShieldCheck size={14} className="text-cyan-400" />
              Admin login
            </Link>
          </div>
        </div>

        {/* Column 2 */}
        <div className="backdrop-blur-lg bg-white/5 border font-serif border-white/10 rounded-2xl p-6">
          <h3 className="text-lg font-serif font-semibold text-white mb-4">
            Quick Links
          </h3>
          <ul className="space-y-2 text-gray-300 text-sm font-serif">
            {[
              { label: "Home", href: "/" },
              { label: "Hospitals", href: "/Hospitals" },
              { label: "Find Doctors", href: "/Doctors" },
              { label: "Login / Sign up", href: "/login" },
              { label: "Register a hospital", href: "/hospital/signup" },
            ].map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="transition hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3 */}
        <div className="backdrop-blur-lg bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="text-lg font-serif font-semibold text-white mb-4">
            Services
          </h3>
          <ul className="space-y-2 text-gray-300 text-sm font-serif">
            <li><Link href="/Doctors" className="transition hover:text-white">Find a doctor</Link></li>
            <li><Link href="/book-appointment" className="transition hover:text-white">Book an appointment</Link></li>
            <li><Link href="/Doctors" className="transition hover:text-white">Online video consultation</Link></li>
            <li><Link href="/Doctor_signup" className="transition hover:text-white">Join as a doctor</Link></li>
            {/* <li className="hover:text-white transition">Specialist Consultations</li> 
            <li className="hover:text-white transition">Hospital Network</li>
            <li className="hover:text-white transition">Medical Records</li>*/}
          </ul>
        </div>

        {/* Cities */}
        <div className="backdrop-blur-lg bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="text-lg font-serif font-semibold text-white mb-4">
            Our Cities
          </h3>
          <ul className="space-y-2 text-gray-300 text-sm font-serif">
            {CITY_NAMES.map((name) => (
              <li key={name}>
                <button type="button" onClick={() => openCity(name)} className="transition hover:text-white">
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact */}
        <div className="backdrop-blur-lg bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="text-lg font-serif font-semibold text-white mb-4">
            Contact Us
          </h3>

          <div className="space-y-3 text-gray-300 text-sm font-serif">

            <div className="flex items-center gap-3">
              <Phone size={16} className="text-cyan-400" />
              <span>+91 70877 87088</span>
            </div>

            <div className="flex items-center gap-3">
              <Mail size={16} className="text-cyan-400" />
              <a href="mailto:kankanaujia29@gmail.com" className="transition hover:text-white">kankanaujia29@gmail.com</a>
            </div>

            <div className="flex items-start gap-3">
              <MapPin size={16} className="mt-1 shrink-0 text-cyan-400" />
              <span>
                CSE Department, Thapar Institute of Engineering and Technology, Patiala 
              </span>
            </div>

          </div>
        </div>

      </div>
      <div className="relative flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-6 text-center font-serif text-sm text-white">
        <p>© {new Date().getFullYear()} MediConnect · MCA Project, Thapar Institute</p>
        <span className="text-gray-500">|</span>
        <Link href="/privacy" className="text-gray-300 transition hover:text-white">
          Privacy Policy
        </Link>
      </div>
    </footer>
  );
}


 
