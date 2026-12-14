import { DATA } from "@/config";
import { env } from "@/config/env";
import { blocksFrom } from "@/lib/checks";
import { sameString, signedPdfUrl } from "@/lib/delivery";
import { APPLY_BOX_TEXT, BUILT_BY, guideTitle } from "@/lib/pdf";
import { getStore } from "@/lib/store";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const lead = await (await getStore()).get(id);
  if (!lead || !sameString(lead.viewToken, new URL(req.url).searchParams.get("t") ?? "")) return Response.json({ status: "missing" }, { status: 404 });
  if (lead.status !== "ready" || !lead.output) return Response.json({ status: lead.status === "ready" ? "error" : lead.status });
  return Response.json({
    status: "ready", title: guideTitle(lead.firstName), blocks: blocksFrom(lead.output), pdfUrl: signedPdfUrl(lead.id),
    applyLink: env.applyLink, applyText: APPLY_BOX_TEXT, disclaimer: DATA.disclaimer, builtBy: BUILT_BY,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
