import { createHmac, timingSafeEqual } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { DATA } from "@/config";
import { env } from "@/config/env";
import type { Lead } from "./store";

export function sameString(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---------- Signed PDF links, good for 30 days ----------
const THIRTY_DAYS = 30 * 24 * 60 * 60;
const sign = (s: string) => createHmac("sha256", env.signingSecret).update(s).digest("base64url");

export function signedPdfUrl(leadId: string, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + THIRTY_DAYS;
  return `${env.publicBaseUrl}/api/pdf/${encodeURIComponent(leadId)}?exp=${exp}&sig=${sign(`pdf:${leadId}:${exp}`)}`;
}
export function verifyPdfSig(leadId: string, exp: string | null, sig: string | null, now = Date.now()): boolean {
  if (!exp || !sig || !/^\d{1,12}$/.test(exp) || Number(exp) * 1000 < now) return false;
  return sameString(sign(`pdf:${leadId}:${exp}`), sig);
}

// ---------- The confirmation page's key: it can only ask how far along the email is, never open the guide ----------
export const statusToken = (leadId: string) => sign(`status:${leadId}`);

// ---------- Delivery email: a fixed template, never written by the AI ----------
export function renderDeliveryEmail(pdfLink: string) {
  const t = DATA.delivery_email;
  return { ...t, body: t.body.replace("[PDF LINK]", () => pdfLink).replace("[YOUTUBE LINK]", () => env.youtubeLink) };
}

// ---------- Kit, API v4 ----------
// Kit's API can't send a one-off email, so a Kit automation does: it starts when the trigger tag is added and sends the
// template above with {{ subscriber.pdf_link }} where [PDF LINK] goes. Here we save the link and tags on the subscriber first.
type KitReply = Record<string, { id?: number; key?: string; added_at?: string; stats?: { last_sent?: string | null } }>;
export async function kit(route: string, body?: unknown): Promise<KitReply> {
  const res = await fetch(`${env.kitApiBase}/v4/${route}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "X-Kit-Api-Key": env.emailProviderKey, "Content-Type": "application/json", Accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Kit ${route} ${res.status}: ${JSON.stringify(json).slice(0, 200)}`);
  return json;
}
/** Creating a Kit field or tag that already exists returns the existing one, so these are safe to repeat. */
const known = new Map<string, Promise<string>>();
function kitOnce(key: string, make: () => Promise<string>) {
  if (!known.has(key)) { const p = make(); known.set(key, p); p.catch(() => known.delete(key)); }
  return known.get(key)!;
}
const kitField = (label: string) => kitOnce(`field:${label}`, async () => (await kit("custom_fields", { label })).custom_field?.key ?? label);
async function kitTag(name: string, email: string) {
  const id = await kitOnce(`tag:${name}`, async () => {
    const tag = (await kit("tags", { name })).tag;
    if (!tag?.id) throw new Error(`Kit gave no id for the tag ${name}`);
    return String(tag.id);
  });
  await kit(`tags/${id}/subscribers`, { email_address: email });
}
export const resetKitCache = () => known.clear(); // for tests

/** `record` saves what the confirmation page needs to follow the email. */
export async function sendDeliveryEmail(lead: Lead, pdfLink: string, record: (p: Partial<Lead>) => Promise<void> = async () => {}): Promise<string> {
  if (!env.emailProviderKey && env.databaseUrl) return "not sent: no EMAIL_PROVIDER_KEY (the CRM sends it)"; // hosted: no disk to write to
  if (!env.emailProviderKey) { // no key yet: write the rendered email to a local outbox
    const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), env.dataDir);
    await mkdir(dir, { recursive: true });
    await appendFile(path.join(dir, "outbox.jsonl"), JSON.stringify({ to: lead.email, at: new Date().toISOString(), ...renderDeliveryEmail(pdfLink) }) + "\n");
    return "not sent: no EMAIL_PROVIDER_KEY (saved to outbox)";
  }
  try {
    const fields: Record<string, string> = {};
    for (const [label, value] of Object.entries({ pdf_link: pdfLink, primary_diagnosis: lead.primaryLabel, lead_type: lead.leadType })) fields[await kitField(label)] = value;
    const { subscriber } = await kit("subscribers", { email_address: lead.email, first_name: lead.firstName, fields });
    await kitTag(`Diagnosis: ${lead.primaryLabel}`, lead.email);
    await kitTag(`Lead type: ${lead.leadType}`, lead.email);
    await record({ kitSubscriberId: subscriber?.id ?? null, emailStartedAt: new Date().toISOString() });
    await kitTag(env.kitTriggerTag, lead.email); // last, because a Kit automation can start the email from it
    if (env.kitSequenceId) { // the direct way: Kit sends the sequence's first email straight away
      const added = (await kit(`sequences/${env.kitSequenceId}/subscribers`, { email_address: lead.email })).subscriber?.added_at;
      // Added before this quiz: they've had the email already, and Kit sends it to each address once.
      if (added && Date.parse(added) < Date.parse(lead.createdAt) - 60_000) await record({ emailRepeat: true });
      return "sent to Kit (added to the email sequence)";
    }
    return "sent to Kit";
  } catch (e) { return `failed: ${(e as Error).message}`; }
}

// ---------- Webhook ----------
/**
 * What the CRM gets for each lead. The brief's fields come first. After them, for the CRM's follow-up emails:
 * guide_status is ready, held (waiting for review on the admin page) or error, and the two links are only set when the
 * guide is ready. guide_link opens the guide on screen; pdf_link downloads the PDF and works for 30 days.
 */
export function webhookPayload(l: Lead) {
  const ready = l.status === "ready";
  return {
    first_name: l.firstName, email: l.email, mobile: l.mobile, sms_consent: l.smsConsent,
    primary_label: l.primaryLabel, secondary_label: l.secondaryLabel, lead_type: l.leadType,
    budget: l.budget, experience: l.experience, readiness: l.readiness, created_at: l.createdAt,
    lead_id: l.id, guide_status: l.status,
    guide_link: ready ? `${env.publicBaseUrl}/result/${encodeURIComponent(l.id)}?t=${encodeURIComponent(l.viewToken)}` : null,
    pdf_link: ready ? signedPdfUrl(l.id) : null,
    pain: STRUGGLES[l.primaryLabel] ?? l.primaryLabel,
    second_pain: l.secondaryLabel ? STRUGGLES[l.secondaryLabel] ?? l.secondaryLabel : null,
  };
}

/** The lead's main ecom struggle in plain words, one per pain area, for the CRM to pick follow-up emails. */
export const STRUGGLES: Record<string, string> = {
  "Picking products": "Can't find a winning product",
  "Testing and numbers": "Doesn't know when to kill or keep a test",
  "Scaling": "Has sales but can't scale",
  "Ads and angles": "Ads don't make people buy",
  "Store and offer": "Store gets visitors but doesn't convert",
  "Next move after a win": "Winners die and they start over",
  "Solid base": "Doing most things right and ready to grow",
};
export async function postWebhook(lead: Lead): Promise<string> {
  if (!env.webhookUrl) return "not sent: no WEBHOOK_URL";
  try {
    const res = await fetch(env.webhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(webhookPayload(lead)), signal: AbortSignal.timeout(15_000) });
    return res.ok ? `sent (${res.status})` : `failed: ${res.status}`;
  } catch (e) { return `failed: ${(e as Error).message}`; }
}

export const maskPhone = (p: string | null) => (p ? p.replace(/\d(?=\d{2})/g, "*") : "none");
