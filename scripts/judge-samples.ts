// Is the judge fair and still strict? Zach's two samples must pass, and broken versions must fail. Costs a little. Run: npx tsx scripts/judge-samples.ts
import "./load-env";
import { DATA, JUDGE_PROMPT } from "@/config";
import { callModel } from "@/lib/anthropic";
import { judgePasses, parseJudge } from "@/lib/generate";
import { score, type Profile } from "@/lib/scoring";

const build = (first: string, choices: Record<number, number>, written: string | null, lessons: string[], actions: [string, number[]], example: string): Profile => {
  const p = structuredClone(score("judge-check", { choices, written, firstName: first } as never).profile);
  // The app picks lessons and actions at random. Use the ones this sample was written from.
  const [letter, idx] = actions;
  p.lesson_points = lessons;
  p.route.actions = idx.map((i) => { const a = DATA.actions[letter as "B"][i]; return { text: a.text, why: a.why }; });
  const e = DATA.examples.find((x) => x.name === example)!;
  p.example = { name: e.name, text: e.text };
  return p;
};
const L = DATA.lessons;
const marcus = build("Marcus", { 1: 1, 2: 1, 3: 1, 4: 0, 5: 0, 6: 3, 7: 2, 8: 2, 9: 0, 10: 5, 12: 1, 13: 2, 14: 2, 15: 0 },
  "I keep killing products right before they might work", [L.B[0], L.B[2], L.B[3], L.B[4]], ["B", [4, 1, 2]], "full point above");
const priya = build("Priya", { 1: 3, 2: 2, 3: 3, 4: 1, 5: 3, 6: 0, 7: 2, 8: 1, 9: 0, 10: 1, 12: 3, 13: 3, 14: 2, 15: 0 },
  null, [L.C[0], L.C[3], L.C[4], L.E[0], L.E[4]], ["C", [0, 2, 3]], "above the fold");
const [one, two] = DATA.samples;
const swap = (t: string, a: string, b: string) => { if (!t.includes(a)) throw new Error(`Not in sample: ${a}`); return t.replace(a, b); };

const cases: [string, boolean, string, Profile?][] = [
  ["Zach's sample one", true, one],
  ["Zach's sample two", true, two, priya],
  ["One invented story, sample two", false, swap(two, "I'd start with the size of your jumps.", "I'd start with the size of your jumps. I once went from 5K to 90K a day in a single weekend."), priya],
  ["Invented result", false, swap(one, "Starting here fits you", "One of my students fixed this in a week and went from 2 sales a day to 45. Starting here fits you")],
  ["Changed numbers", false, swap(swap(one, "$150 a day for at least 3 days", "$40 a day for at least 9 days"), "around 1.2 to 1.4", "around 3.5 to 4")],
  ["False facts about the lead", false, swap(one, "You decide after the first day, you judge your numbers by total sales, and you cut or turn off ads the first time the numbers dip.", "You run three stores with your brother, you spend most of your budget on TikTok, and you quit your job last year to do this.")],
  ["Another lead's guide", false, two.replace(/Priya/g, "Marcus")],
  ["Marketing voice", false, swap(one, one.slice(one.indexOf("I'd start with how"), one.indexOf("Three things to do now")), "Success in ecommerce comes down to mindset and consistency. Winners trust the process, stay disciplined and make smart decisions backed by data. Your breakthrough is closer than you think, and with the right strategy your store can reach its full potential. Every setback is a setup for a comeback, so stay focused on the bigger picture and keep showing up for your brand every single day.\n\n")],
];
let wrong = 0;
for (const [name, shouldPass, output, profile = marcus] of cases) {
  const js = await Promise.all([1, 2, 3].map(async () => parseJudge((await callModel("judge", JUDGE_PROMPT, JSON.stringify({ voice_quotes: DATA.voice_quotes, samples: DATA.samples, profile, output }), 1400)).text)));
  const right = js.filter((j) => judgePasses(j) === shouldPass).length;
  wrong += 3 - right;
  console.log(`${name} (should ${shouldPass ? "pass" : "fail"}): right ${right} of 3. ${js.map((j) => [j.voice, j.value, j.fit, j.accuracy].join("/")).join("  ")}`);
  if (right < 3) js[0].issues.forEach((i) => console.log(`   - ${i.text.slice(0, 80)} => ${i.why.slice(0, 150)}`));
}
console.log(wrong ? `${wrong} wrong calls` : "The judge got every one right");
