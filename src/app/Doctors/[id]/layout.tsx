import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Browser tab shows the doctor's name, e.g. "Dr. Sanjay Verma · Neurology · MediConnect".
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { data } = await supabaseAdmin
    .from("doctors")
    .select("name, specialization")
    .eq("id", id)
    .eq("approved", true)
    .maybeSingle();
  return { title: data ? `${data.name} · ${data.specialization}` : "Doctor" };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
