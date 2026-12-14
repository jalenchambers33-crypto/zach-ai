"use client";
import { useEffect, useState } from "react";
import type { Block } from "@/lib/checks";
import Waiting from "@/app/Waiting";

type Ready = { status: "ready"; title: string; blocks: Block[]; pdfUrl: string; applyLink: string; applyText: string; disclaimer: string; builtBy: string };
type Data = Ready | { status: "pending" | "held" | "error" | "missing" | "slow" };

const MESSAGES = {
  held: ["Your guide is almost ready", "Zach's team is giving it a final check. It will come to your email."],
  slow: ["This is taking longer than usual", "Your guide is still being written. It will come to your email as soon as it's done, so you can close this page."],
  error: ["Something went wrong building your guide", "That's on our side, not yours. Please try again in a few minutes."],
  missing: ["We can't find that guide", "Check the link in your email, or start again."],
} as const;

export default function Result({ id, token }: { id: string; token: string }) {
  const [data, setData] = useState<Data>({ status: "pending" });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, stopped = false;
    const started = Date.now();
    async function poll() {
      let next: Data = { status: "pending" };
      try { next = await (await fetch(`/api/result/${encodeURIComponent(id)}?t=${encodeURIComponent(token)}`, { cache: "no-store" })).json(); } catch { /* connection blip: keep polling */ }
      if (stopped) return;
      if (next.status !== "pending") return setData(next);
      if (Date.now() - started > 5 * 60_000) return setData({ status: "slow" });
      timer = setTimeout(poll, 2000);
    }
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [id, token]);

  if (data.status === "pending") return <Waiting />;
  if (data.status !== "ready") {
    const [title, body] = MESSAGES[data.status] ?? MESSAGES.error;
    return <main><h1 style={{ fontSize: "clamp(28px, 7.4vw, 38px)" }}>{title}</h1><p>{body}</p>{(data.status === "error" || data.status === "missing") && <a className="btn" href="/">Start again</a>}</main>;
  }

  const items = data.blocks.filter((b) => b.kind === "item");
  return (
    <main className="guide">
      <h1>{data.title}</h1>
      <a className="btn plain" href={`${data.pdfUrl}&download=1`}>Download the PDF</a>
      {data.blocks.map((b, i) => {
        if (b.kind === "heading") return <h2 key={i}>{b.text}</h2>;
        if (b.kind === "para") return <p key={i}>{b.text}</p>;
        if (b !== items[0]) return null;
        return <ol key={i}>{items.map((it) => <li key={it.num}><b aria-hidden>{it.num}.</b><span>{it.text}</span></li>)}</ol>;
      })}
      <section className="apply">
        <h2>{data.applyText}</h2>
        <a className="btn" href={data.applyLink} target="_blank" rel="noopener">Apply to BrandBuilt</a>
      </section>
      <a className="btn plain" href={`${data.pdfUrl}&download=1`}>Download the PDF</a>
      <p className="foot">{data.disclaimer}<br />{data.builtBy}</p>
    </main>
  );
}
