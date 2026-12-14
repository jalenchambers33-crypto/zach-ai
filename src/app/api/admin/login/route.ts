import { ADMIN_COOKIE, ADMIN_HOURS, adminToken, checkPassword } from "@/lib/adminAuth";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { cookies } from "next/headers";

export async function POST(req: Request) {
  if (!rateLimit(`admin:${clientIp(req.headers)}`, 10)) return new Response("Too many tries. Wait an hour.", { status: 429 });
  const ok = checkPassword(String((await req.formData()).get("password") ?? ""));
  if (ok) (await cookies()).set(ADMIN_COOKIE, adminToken(), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: ADMIN_HOURS * 3600 });
  return new Response(null, { status: 303, headers: { Location: ok ? "/admin" : "/admin?wrong=1" } });
}
