import { verifyPdfSig } from "@/lib/delivery";
import { pdfFileName } from "@/lib/pdf";
import { getStore } from "@/lib/store";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const q = new URL(req.url).searchParams;
  if (!verifyPdfSig(id, q.get("exp"), q.get("sig"))) return new Response("This link has expired or isn't valid.", { status: 403 });
  const store = await getStore();
  const [lead, bytes] = [await store.get(id), await store.loadPdf(id)];
  if (!lead || lead.status !== "ready" || !bytes) return new Response("Not found", { status: 404 });
  const name = pdfFileName(lead.firstName);
  const kind = q.get("download") ? "attachment" : "inline"; // the email link opens it, the page button downloads it
  return new Response(bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${kind}; filename="${name.replace(/[^\x20-\x7E]|"/g, "")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
