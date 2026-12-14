// Checks knowledge/course-additions.json line by line and adds what passes to src/config/knowledge.json.
// Drops: lines the guide's rule check would flag, lessons over 50 words, bad fields, near duplicates, and voice quotes
// that can't be found word for word in the course captions. Prints what it dropped and why.
// Run: npx tsx scripts/merge-course.ts            (dry run)
//      npx tsx scripts/merge-course.ts --write    (writes knowledge.json)
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { BRIEF_DATA, DATA } from "../src/config";
import { ruleCheck } from "../src/lib/checks";
import { randomAnswers, score } from "../src/lib/scoring";

type Act = { text: string; why: string; funding: string; time: string; needs?: string };
const add = JSON.parse(readFileSync("knowledge/course-additions.json", "utf8")) as {
  lessons: Record<string, string[]>; actions: Record<string, Act[]>;
  examples: { name: string; letters: string[]; text: string }[]; voice_quotes: string[];
};
const kPath = "src/config/knowledge.json";
const k = JSON.parse(readFileSync(kPath, "utf8"));
const LETTERS = Object.keys(DATA.letters);
const base = score("merge-check", randomAnswers("merge-check")).profile;
const dropped: string[] = [];
const words = (s: string) => s.trim().split(/\s+/).length;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9$% ]+/g, " ").replace(/\s+/g, " ").trim();
const captions = norm(readdirSync("knowledge/course-transcripts").map((f) => readFileSync(`knowledge/course-transcripts/${f}`, "utf8").replace(/^\[[\d:]+\] /gm, "")).join(" "));

// Near duplicates: most of a line's longer words already appear together in one known line.
const known = [...Object.values(DATA.lessons).flat(), ...Object.values(DATA.actions).flat().map((a) => a.text)].map(norm);
const keyWords = (s: string) => new Set(norm(s).split(" ").filter((w) => w.length > 4));
const isDup = (s: string) => { const a = keyWords(s); if (a.size < 4) return false; return known.some((kn) => { const b = keyWords(kn); let n = 0; for (const w of a) if (b.has(w)) n++; return n / a.size >= 0.7; }); };

function passes(line: string, what: string, maxWords: number) {
  const r = ruleCheck(line, { ...base, lesson_points: [line] });
  const problems = r.problems.filter((p) => !/heading|word count|words/i.test(p));
  if (problems.length) dropped.push(`${what}: ${problems.join("; ")}: ${line}`);
  else if (words(line) > maxWords) dropped.push(`${what}: ${words(line)} words: ${line}`);
  else if (isDup(line)) dropped.push(`${what}: already known: ${line}`);
  else { known.push(norm(line)); return true; }
  return false;
}

const out = { lessons: 0, actions: 0, examples: 0, quotes: 0 };
for (const L of LETTERS) {
  for (const l of add.lessons?.[L] ?? []) if (passes(l, `lesson ${L}`, 50)) { (k.lessons[L] ??= []).push(l); out.lessons++; }
  for (const a of add.actions?.[L] ?? []) {
    const ok = ["any", "none", "small", "test"].includes(a.funding) && ["any", "low", "high"].includes(a.time) && (!a.needs || ["store", "ads", "sales"].includes(a.needs));
    if (!ok) { dropped.push(`action ${L}: bad fields ${JSON.stringify([a.funding, a.time, a.needs])}: ${a.text}`); continue; }
    if (passes(a.text, `action ${L}`, 45) && passes(a.why, `action why ${L}`, 35)) {
      const act: Act = { text: a.text, why: a.why, funding: a.funding, time: a.time };
      if (a.needs) act.needs = a.needs;
      (k.actions[L] ??= []).push(act); out.actions++;
    }
  }
}
const exNames = new Set([...BRIEF_DATA.examples, ...k.examples].map((e: { name: string }) => e.name.toLowerCase()));
for (const e of add.examples ?? []) {
  if (!e.letters?.length || !e.letters.every((l) => LETTERS.includes(l))) { dropped.push(`example: bad letters: ${e.name}`); continue; }
  if (exNames.has(e.name.toLowerCase())) { dropped.push(`example: name taken: ${e.name}`); continue; }
  if (passes(e.text, `example ${e.name}`, 70)) { k.examples.push(e); exNames.add(e.name.toLowerCase()); out.examples++; }
}
for (const q of add.voice_quotes ?? []) {
  if (!captions.includes(norm(q))) dropped.push(`quote: not found word for word in the captions: ${q}`);
  else if (passes(q, "quote", 25)) { k.voice_quotes.push(q); out.quotes++; }
}

console.log(`Would add ${out.lessons} lessons, ${out.actions} actions, ${out.examples} examples, ${out.quotes} quotes. Dropped ${dropped.length}:`);
for (const d of dropped) console.log("  - " + d);
if (process.argv.includes("--write")) {
  k._sources += " Course lessons from BrandBuilt on Whop (Zach), 44 lessons without the call recordings: captions in knowledge/course-transcripts, notes in knowledge/course-notes.";
  writeFileSync(kPath, JSON.stringify(k, null, 2) + "\n");
  console.log("Wrote " + kPath);
}
