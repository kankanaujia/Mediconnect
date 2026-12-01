import type { Metadata } from "next";

export const metadata: Metadata = { title: "Patient Sign up" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
