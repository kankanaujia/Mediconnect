import { redirect } from "next/navigation";

// All roles now share one login page.
export default function OldLoginPage() {
  redirect("/login");
}
