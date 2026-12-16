import { after } from "next/server";
import { env } from "@/config/env";
import { statusToken } from "@/lib/delivery";
import { createLead, runLead } from "@/lib/pipeline";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { validateSubmission } from "@/lib/validate";

export const maxDuration = 300;

export async function POST(req: Request) {
  if (!rateLimit(`submit:${clientIp(req.headers)}`, env.rateLimitPerHour)) {
    return Response.json({ error: "Too many tries from this connection. Please wait a bit and try again." }, { status: 429 });
  }
  const v = validateSubmission(await req.json().catch(() => null));
  if (!v.ok) return Response.json({ errors: v.errors }, { status: 422 });
  const lead = await createLead(v.value);
  after(() => runLead(lead.id)); // the guide is written after this response; the result page polls for it
  return Response.json({ id: lead.id, token: lead.viewToken, statusToken: statusToken(lead.id) }); // nothing about scoring or lead type
}
