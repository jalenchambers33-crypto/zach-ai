import { DATA } from "@/config";
import { cleanPhone } from "./phone";
import { cleanWritten, type Choices } from "./scoring";

export interface Submission { choices: Choices; written: string | null; firstName: string; email: string; mobile: string | null; smsConsent: boolean }

/** Server-side validation of everything the browser sends. Errors are keyed by field. */
export function validateSubmission(body: unknown): { ok: true; value: Submission } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const raw = (b.choices && typeof b.choices === "object" ? b.choices : {}) as Record<string, unknown>;
  const choices: Choices = {};
  for (const q of DATA.questions) {
    if (q.written) continue;
    const v = raw[String(q.n)];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v >= q.options.length) errors[`q${q.n}`] = "Pick one answer.";
    else choices[q.n] = v;
  }
  if (b.written != null && typeof b.written !== "string") errors.q11 = "Text only.";
  const written = cleanWritten(b.written);

  const firstName = typeof b.firstName === "string" ? b.firstName.replace(/\s+/g, " ").trim() : "";
  if (!firstName) errors.firstName = "Please enter your first name.";
  else if (firstName.length > 40 || !/^\p{L}[\p{L}\p{M}' .\u2019-]*$/u.test(firstName)) errors.firstName = "Please enter just your first name.";

  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!email) errors.email = "Please enter your email.";
  else if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "That email doesn't look right.";

  // The number is required. Agreeing to texts is still their choice.
  const mobile = cleanPhone(b.mobile);
  if (!mobile) errors.mobile = typeof b.mobile === "string" && b.mobile.trim() ? "That number doesn't look right. Check it and try again." : "Please enter your mobile number.";
  if (Object.keys(errors).length || !mobile) return { ok: false, errors };
  return { ok: true, value: { choices, written, firstName, email, mobile, smsConsent: b.smsConsent === true } };
}
