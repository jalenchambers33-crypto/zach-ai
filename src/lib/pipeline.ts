import { randomBytes, randomUUID } from "node:crypto";
import { env } from "@/config/env";
import type { ModelFn } from "./anthropic";
import { maskPhone, postWebhook, sendDeliveryEmail, signedPdfUrl } from "./delivery";
import { generateGuide } from "./generate";
import { makePdf } from "./pdf";
import { score } from "./scoring";
import { getStore, type Lead } from "./store";
import type { Submission } from "./validate";

export async function createLead(sub: Submission, opts: { isTest?: boolean } = {}): Promise<Lead> {
  const id = randomUUID();
  const { profile, leadType, readiness } = score(id, sub);
  const now = new Date().toISOString();
  const lead: Lead = {
    id, viewToken: randomBytes(18).toString("base64url"), createdAt: now, status: "pending", isTest: !!opts.isTest,
    firstName: sub.firstName, email: sub.email, mobile: sub.mobile,
    smsConsent: sub.smsConsent, smsConsentAt: sub.smsConsent ? now : null, smsConsentText: sub.smsConsent ? consentWording() : null,
    answers: sub.choices, writtenAnswer: sub.written, profile,
    primaryLabel: profile.primary.label, secondaryLabel: profile.secondary?.label ?? null,
    leadType, budget: profile.situation.budget, experience: profile.situation.experience, readiness,
    output: null, judge: null, similarity: null, attempts: [], flagged: false, flagReason: null,
    pdfLocation: null, emailStatus: null, webhookStatus: null, error: null,
  };
  await (await getStore()).insert(lead);
  return lead;
}

/** The consent text with the links as they stood when the lead ticked the box. */
export function consentWording() {
  return env.smsConsentText
    .replace("[PRIVACY POLICY LINK]", () => (env.privacyPolicyLink ? `Privacy Policy (${env.privacyPolicyLink})` : "[PRIVACY POLICY LINK]"))
    .replace("[TERMS LINK]", () => (env.termsLink ? `Terms (${env.termsLink})` : "[TERMS LINK]"));
}

/** Writes, checks, saves and delivers one guide. Never throws: a failure is saved on the lead for the admin page. */
export async function runLead(id: string, model?: ModelFn): Promise<Lead> {
  const store = await getStore();
  const lead = await store.get(id);
  if (!lead) throw new Error("Lead not found");
  const save = async (patch: Partial<Lead>) => { await store.update(id, patch); Object.assign(lead, patch); };
  try {
    const gen = await generateGuide(lead.profile, await store.outputs(id), model);
    const date = new Date(lead.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
    const pdf = await makePdf({ firstName: lead.firstName, date, output: gen.text, applyLink: env.applyLink });
    const tooLong = pdf.pages > 2;
    await save({
      output: gen.text, judge: gen.judge, similarity: gen.similarity, attempts: gen.attempts,
      flagged: gen.flagged || tooLong, flagReason: [gen.flagReason, tooLong ? `The PDF is ${pdf.pages} pages` : null].filter(Boolean).join(". ") || null,
      pdfLocation: await store.savePdf(id, pdf.bytes), error: null,
      // A guide with an invented dollar figure or a guarantee is held, never sent.
      status: gen.compliant ? "ready" : "held",
    });
    if (!lead.isTest) {
      // The webhook goes out for held guides too, so the lead still reaches follow-up. A guide written again from the
      // admin page sends it again, so the CRM gets the links once the guide is ready.
      const [emailStatus, webhookStatus] = await Promise.all([
        gen.compliant ? sendDeliveryEmail(lead, signedPdfUrl(id), save) : Promise.resolve("not sent: guide is held"),
        postWebhook(lead),
      ]);
      await save({ emailStatus, webhookStatus });
    }
    console.info(`[lead ${id}] ${lead.status}, tries ${gen.attempts.length}, flagged ${lead.flagged}, mobile ${maskPhone(lead.mobile)}, email ${lead.emailStatus}, webhook ${lead.webhookStatus}`);
  } catch (e) {
    const error = (e as Error).message;
    console.error(`[lead ${id}] error: ${error}`);
    await save({ status: "error", error });
    // The lead still goes to the CRM, marked as an error with no links, so nobody is lost.
    if (!lead.isTest && !lead.webhookStatus?.startsWith("sent")) await save({ webhookStatus: await postWebhook(lead) });
  }
  return lead;
}
