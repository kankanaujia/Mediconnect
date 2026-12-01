import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hashPassword, verifyPassword } from "@/lib/password";
import { shapePatient, type PatientRow } from "@/lib/patientProfile";
import { setSessionCookie, type SessionRole } from "@/lib/session";
import { clearRateLimit, clientIp, hitRateLimit, tooManyAttempts } from "@/lib/rateLimit";
import { accountTables, parseRole } from "@/lib/accounts";

const invalid = () =>
  NextResponse.json({ error: "Invalid email or password" }, { status: 401 });

// Order used when the same email and password match more than one account.
const ROLE_ORDER: SessionRole[] = ["patient", "doctor", "hospital", "admin"];

type AccountRow = Record<string, unknown> & { id: string; password: string };

async function findAccount(role: SessionRole, email: string) {
  const { data } = await supabaseAdmin
    .from(accountTables[role])
    .select("*")
    .eq("email", email)
    .maybeSingle();
  return (data as AccountRow | null) ?? null;
}

/**
 * POST { email, password, role? }
 * One login for everyone: without a role, the server finds which account
 * (patient, doctor, hospital or admin) this email and password belong to.
 * If they match more than one, it answers 409 with the roles to choose from.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    role?: string;
    email?: string;
    password?: string;
  };

  const askedRole = body.role ? parseRole(body.role) : null;
  const email = (body.email ?? "").trim();
  const password = (body.password ?? "").trim();

  if (!email || !password || (body.role && !askedRole)) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  // Slow down password guessing: per account and per IP, 15 minute windows.
  const accountKey = `login:${email.toLowerCase()}`;
  const wait = Math.max(
    hitRateLimit(accountKey, 8, 15 * 60),
    hitRateLimit(`login-ip:${clientIp(req)}`, 30, 15 * 60)
  );
  if (wait > 0) {
    return tooManyAttempts(wait);
  }

  const roles = askedRole ? [askedRole] : ROLE_ORDER;
  const found = await Promise.all(roles.map(async (role) => ({ role, row: await findAccount(role, email) })));
  const matches = found
    .filter((f): f is { role: SessionRole; row: AccountRow } => f.row !== null)
    .map((f) => ({ ...f, check: verifyPassword(password, f.row.password) }))
    .filter((f) => f.check.ok);

  if (matches.length === 0) {
    return invalid();
  }
  if (matches.length > 1) {
    return NextResponse.json(
      { error: "This email has more than one account. Choose how to continue.", roles: matches.map((m) => m.role) },
      { status: 409 }
    );
  }

  const { role, row: data, check } = matches[0];

  // Only say why a doctor cannot log in once they have proven the password.
  if (role === "doctor" && data.approved !== true) {
    return NextResponse.json(
      {
        error: data.rejected_at
          ? "Your doctor account was not approved. Please contact the hospital administrator."
          : "Your doctor account is waiting for approval by the hospital or MediConnect. You can log in once it is approved.",
      },
      { status: 403 }
    );
  }

  let hospitalId: string | undefined;
  if (role === "hospital") {
    const { data: hospital } = await supabaseAdmin
      .from("hospitals")
      .select("id, name, approved, rejected_at")
      .eq("id", String(data.hospital_id))
      .maybeSingle();
    if (!hospital || hospital.approved !== true) {
      return NextResponse.json(
        {
          error: hospital?.rejected_at
            ? "This hospital's registration was not approved. Please contact MediConnect."
            : "Your hospital is waiting for MediConnect approval. You can log in once it is approved.",
        },
        { status: 403 }
      );
    }
    hospitalId = hospital.id;
    data.hospital_name = hospital.name;
  }

  clearRateLimit(accountKey);

  if (check.needsRehash) {
    await supabaseAdmin
      .from(accountTables[role])
      .update({ password: hashPassword(password) })
      .eq("id", data.id);
  }

  const account: Record<string, unknown> = { ...data };
  delete account.password;
  const user = role === "patient" ? shapePatient(data as unknown as PatientRow) : account;

  return setSessionCookie(NextResponse.json({ ...user, role }, { status: 200 }), role, data.id, hospitalId);
}
