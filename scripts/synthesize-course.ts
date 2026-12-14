// Second pass for the course lessons: reads knowledge/course-notes and proposes additions to src/config/knowledge.json
// (new lessons, actions, examples and Zach's own lines), avoiding what the app already knows. Writes
// knowledge/course-additions.json for checking; it changes nothing in the app. Costs money.
// Run: npx tsx scripts/synthesize-course.ts
import "./load-env";
import Anthropic from "@anthropic-ai/sdk";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { DATA } from "@/config";
import knowledge from "../src/config/knowledge.json";

const areas = Object.entries(DATA.letters).map(([k, v]) => [
  `${k} ${v.label}`,
  `  Held back (paid members only, never teach): ${v.held_back.join("; ")}`,
  `  Lessons already known:`,
  ...(DATA.lessons[k as "A"] ?? []).map((l) => `  - ${l}`),
  `  Actions already known:`,
  ...(DATA.actions[k as "A"] ?? []).map((a) => `  - ${a.text}`),
].join("\n")).join("\n\n");
const examples = DATA.examples.map((e) => `- ${e.name}: ${e.text}`).join("\n");

const SYSTEM = `You help build Zach AI, a free lead magnet that writes a short personal guide in the voice of Zach, a branded dropshipping coach (Meta ads, Shopify). Below is what the app already knows, by area, then notes on the lessons of Zach's paid course. Your job: pick the best new teaching from the notes and write it in the app's format.

What the app knows now:
${areas}

Examples already known:
${examples}

Who is teaching: the lessons are from BrandBuilt's course, but the speaker never says his name, and some may be another coach on the team. So treat them as the mentorship's teaching: never write "Zach says", "Zach tested" or any story or result as Zach's own. Where a lesson's notes say its advice conflicts with what is already known, leave that point out.

Rules for everything you write:
- Only teaching that is new or clearly sharper than what is already known. No duplicates or near duplicates.
- Never teach a held back topic, and nothing marked (paid) or step by step course method. A free guide names what matters and why; it does not give the full method.
- No income claims, student results, program or product prices for BrandBuilt, guarantees, or promises of results. Dollar amounts only when they describe a product's price point or ad spend in Zach's own example, exactly as in the notes.
- Nothing marked (unsure).
- Plain, simple words, short sentences, written to "you". No em dashes, semicolons, hype words, or the words "deeply", "crucial", "leverage", "unlock", "game-changer", "journey", "delve", "robust", "seamless", "elevate", "landscape", "navigate".
- Each lesson is one point, 50 words or fewer, saying what Zach teaches and why.
- Each action is one thing the reader can do this week, with a "why" of one short sentence saying why it matters, without naming who taught it.

Return only JSON, no markdown fences, in exactly this shape:
{
  "lessons": { "A": [string], "B": [string], "C": [string], "D": [string], "E": [string], "F": [string], "S": [string] },
  "actions": { "A": [action], ... same letters },
  "examples": [ { "name": "two or three words", "letters": ["A"], "text": "Zach's own story or test, 60 words or fewer" } ],
  "voice_quotes": [ "a line Zach said, copied exactly from the notes' Real lines, under 25 words" ],
  "sources": { "<lesson or example text>": "<course lesson title it came from>" }
}
where an action is { "text": string, "why": string, "funding": "any" | "none" | "small" | "test", "time": "any" | "low" | "high", "needs": "store" | "ads" | "sales" (only if the action needs the reader to already have that) }.
funding is the ad budget the action suits: "none" is no money for ads right now, "small" is under $500 in the next 30 days, "test" is $500 or more. Use "any" unless it only fits one. time is "high" if it takes many hours a week.
Aim for about 4 to 8 lessons and 2 to 4 actions per area where the notes support them. Leave "examples" and "voice_quotes" as empty arrays. Fewer is fine. Quality over count.`;

const notes = readdirSync("knowledge/course-notes").filter((f) => f.endsWith(".md")).sort()
  .map((f) => readFileSync(`knowledge/course-notes/${f}`, "utf8")).join("\n\n---\n\n");
const client = new Anthropic({ timeout: 1_200_000 });
const msg = await client.messages.stream({
  model: "claude-opus-5-5", max_tokens: 32000,
  thinking: { type: "adaptive" }, output_config: { effort: "high" },
  system: SYSTEM,
  messages: [{ role: "user", content: `<course_notes>\n${notes}\n</course_notes>` }],
} as never).finalMessage();
const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").replace(/^```(json)?|```$/gm, "").trim();
writeFileSync("knowledge/course-additions.json", JSON.stringify(JSON.parse(text), null, 2) + "\n");
console.log(`${msg.stop_reason}, ${msg.usage.input_tokens} in, ${msg.usage.output_tokens} out, $${(msg.usage.input_tokens * 4 / 1e6 + msg.usage.output_tokens * 20 / 1e6).toFixed(2)}`);
void knowledge;
