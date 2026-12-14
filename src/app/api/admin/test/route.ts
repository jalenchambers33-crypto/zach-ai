import { randomUUID } from "node:crypto";
import { isAdmin } from "@/lib/adminAuth";
import { createLead, runLead } from "@/lib/pipeline";
import { realisticAnswers } from "@/lib/scoring";

export const maxDuration = 300;

/** "Run a test": random answers through the real pipeline, with no email and no webhook. */
export async function POST() {
  if (!(await isAdmin())) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const a = realisticAnswers(randomUUID(), "Sam");
  const lead = await createLead({ ...a, email: "test@example.com", mobile: null, smsConsent: false }, { isTest: true });
  const { profile, leadType, output, judge, similarity, attempts, status, flagReason, error } = await runLead(lead.id);
  return Response.json({ profile, leadType, output, judge, similarity, attempts: attempts.length, status, flagReason, error });
}
