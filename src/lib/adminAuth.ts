import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "@/config/env";
import { sameString } from "./delivery";

export const ADMIN_COOKIE = "zach_admin";
export const ADMIN_HOURS = 12;
const sign = (exp: number) => createHmac("sha256", env.signingSecret).update(`admin:${env.adminPassword}:${exp}`).digest("base64url");

export const checkPassword = (pw: string) => Boolean(env.adminPassword) && sameString(pw, env.adminPassword);
export function adminToken(now = Date.now()) { const exp = now + ADMIN_HOURS * 3600_000; return `${exp}.${sign(exp)}`; }
export function validAdminToken(token: string | undefined, now = Date.now()) {
  if (!env.adminPassword || !token) return false;
  const [exp, sig] = token.split(".");
  return Number(exp) > now && sameString(sign(Number(exp)), sig ?? "");
}
export const isAdmin = async () => validAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
