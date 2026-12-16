import { env } from "@/config/env";
import { sameString, statusToken } from "@/lib/delivery";
import { emailStage } from "@/lib/emailProgress";
import { getStore } from "@/lib/store";

/** The confirmation page, on its own site, asks this how far along the guide email is. It returns one word. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const headers = { "Cache-Control": "no-store", Vary: "Origin", ...(env.confirmationUrl && { "Access-Control-Allow-Origin": new URL(env.confirmationUrl).origin }) };
  if (!sameString(statusToken(id), new URL(req.url).searchParams.get("s") ?? "")) return Response.json({ stage: "missing" }, { status: 404, headers });
  const store = await getStore();
  const lead = await store.get(id);
  if (!lead) return Response.json({ stage: "missing" }, { status: 404, headers });
  return Response.json({ stage: await emailStage(lead, (p) => store.update(id, p)) }, { headers });
}
