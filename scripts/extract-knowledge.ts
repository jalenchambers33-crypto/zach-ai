// First pass over the class transcripts: Claude lists Zach's teaching with timestamps, for a person to check before
// anything goes into the app. Writes knowledge/notes/<name>.md. Costs money. Run: npx tsx scripts/extract-knowledge.ts
import "./load-env";
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { DATA } from "@/config";

const current = Object.entries(DATA.letters).map(([k, v]) => `${k} ${v.label}\n  Held back (paid only): ${v.held_back.join("; ")}\n  Already known:\n${(DATA.lessons[k as "A"] ?? []).map((l) => `  - ${l}`).join("\n")}`).join("\n\n");
const SYSTEM = `You help build Zach AI, a free lead magnet that writes a short personal guide in the voice of Zach, a branded dropshipping coach (Meta ads, Shopify) who runs the BrandBuilt mentorship. You get an automatic transcript of one recorded class from inside the mentorship. The transcript has errors, especially in numbers, names and tool names.

The guide teaches in six areas, and some topics are kept for paying members only:
${current}

Write notes in markdown with these sections:
## Who is talking
Is this Zach teaching, a student call, or someone else? Who says the teaching parts? If the main speaker may not be Zach, say so plainly.
## New teaching
Points that add to or sharpen what is already known. One bullet each: [area letter] [timestamp] the point in plain words, with every number exactly as said. Mark (unsure) when the transcript may have misheard a number or word. Mark (paid) when it is step by step method that belongs to a held back topic, or detailed course method that a free guide should only name, not teach.
## Conflicts
Anything that disagrees with what is already known, with timestamps.
## Stories and examples
Zach's own results, tests and stories, with numbers and timestamps. Mark student stories as students'.
## Real lines
Up to 10 short lines (under 25 words) that show how Zach talks, copied from the transcript with timestamps, only from Zach.
## Do not use
Income claims, student results, program prices, guarantees, or advice a free guide must not give.
Be faithful to the transcript. Do not add knowledge of your own.`;

const client = new Anthropic({ timeout: 600_000 });
const only = process.argv.slice(2);
const SRC = process.env.SRC ?? "knowledge/transcripts", OUT = process.env.OUT ?? "knowledge/notes";
mkdirSync(OUT, { recursive: true });
const files = readdirSync(SRC).filter((f) => f.endsWith(".txt") && (!only.length || only.some((o) => f.startsWith(o))));
const queue = [...files];
const one = async (f: string) => {
  const out = `${OUT}/${f.replace(/\.txt$/, ".md")}`;
  if (existsSync(out)) return;
  const t0 = Date.now();
  const msg = await client.messages.stream({
    model: "claude-opus-5-5", max_tokens: 16000,
    thinking: { type: "adaptive" }, output_config: { effort: "high" },
    system: SYSTEM,
    messages: [{ role: "user", content: `${SRC.includes("course") ? "Course lesson" : "Recording"} title: ${f.replace(/\.txt$/, "").replace(/^\d+ /, "")}\n\n<transcript>\n${readFileSync(`${SRC}/${f}`, "utf8")}\n</transcript>` }],
  } as never).finalMessage();
  const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  writeFileSync(out, `# ${f.replace(/\.txt$/, "")}\n\n${text}\n`);
  console.log(`${f}: ${msg.stop_reason}, ${msg.usage.input_tokens} in, ${msg.usage.output_tokens} out, ${Math.round((Date.now() - t0) / 1000)}s`);
};
// Six at a time, to stay inside the rate limit.
await Promise.all(Array.from({ length: 6 }, async () => { for (let f; (f = queue.shift()); ) await one(f).catch((e) => console.log(`${f}: FAILED ${(e as Error).message}`)); }));
