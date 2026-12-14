import { isAdmin } from "@/lib/adminAuth";
import { runLead } from "@/lib/pipeline";
import { getStore } from "@/lib/store";

export const maxDuration = 300;

/** Writes a fresh guide for a lead whose guide errored, was held, or never finished, and delivers it if it passes. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: unknown };
  const lead = typeof id === "string" ? await (await getStore()).get(id) : null;
  if (!lead) return Response.json({ error: "Lead not found." }, { status: 404 });
  if (lead.status === "ready") return Response.json({ error: "This guide was already delivered." }, { status: 409 });
  const { status, error } = await runLead(lead.id);
  return Response.json({ status, error });
}
