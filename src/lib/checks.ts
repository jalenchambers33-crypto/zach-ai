import { BRIEF_DATA, DATA } from "@/config";
import type { Profile } from "./scoring";

/** Applied to every model output before any check, so the checked text is exactly the shipped text. */
export function normalizeOutput(raw: string): string {
  return raw.replace(/\r\n?/g, "\n").replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u00A0/g, " ")
    .split("\n").map((l) => l.trimEnd()).join("\n").trim();
}

const TELL_PATTERNS = DATA.ai_tell_patterns.map((p) => new RegExp(p, "iu"));
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Anchored at the start only, so "unlocked" is caught but "there's the" does not trip "here's the". Single words ending in e also match -ing.
const TELL_WORDS = DATA.ai_tell_words.map((w) => ({ w, re: new RegExp(`(?<![a-z])${/^[a-z]+e$/.test(w) ? `${w.slice(0, -1)}(?:e|ing)` : escapeRe(w)}`, "i") }));

// Money in the ways someone could restate a goal: $500, $1,500, $10k, 3K, 10 thousand, 10,000.
const MONEY_RE = /\$\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|thousand|million)\b)?|(?<![\w$.,])(?:\d[\d,]*(?:\.\d+)?\s?(?:k|thousand|million)\b|\d{1,3}(?:,\d{3})+)/gi;
const moneyIn = (s: string) => s.match(MONEY_RE) ?? [];
function amount(s: string): number {
  const n = Number(s.replace(/[^\d.]/g, ""));
  return /million$/i.test(s) ? n * 1e6 : /(k|thousand)$/i.test(s) ? n * 1e3 : n;
}

/** Amounts in the example, lesson points, insights, actions and held_back topics, which the writer has to name. written_answer is deliberately not a source. */
export function allowedMoney(p: Profile): Set<number> {
  const sources = [p.example.text, ...p.lesson_points, ...p.insights, ...p.route.held_back, ...p.route.actions.flatMap((a) => [a.text, a.why])];
  return new Set(sources.flatMap(moneyIn).map(amount));
}

export interface RuleResult {
  ok: boolean;
  problems: string[];
  /** The subset that must never reach a lead: income-sized amounts Zach didn't give, guarantees, the lead type. */
  compliance: string[];
}

export function ruleCheck(text: string, profile: Profile): RuleResult {
  const problems = new Set<string>(), compliance = new Set<string>();
  const serious = (p: string) => { problems.add(p); compliance.add(p); };
  for (const { w, re } of TELL_WORDS) if (re.test(text)) (w.startsWith("guarantee") ? serious(`Uses "${w}"`) : problems.add(`Uses "${w}"`));
  for (const re of TELL_PATTERNS) { const m = text.match(re); if (m) problems.add(`Uses a banned pattern or character: "${m[0].trim().slice(0, 90)}"`); }
  if (text.includes("\u2014")) problems.add("Contains an em dash");
  if (/\blead type\b/i.test(text)) serious('Contains "lead type"');
  const internal = text.match(/\b(letters?|scor(?:e|es|ed|ing))\b/i);
  if (internal) problems.add(`Contains the word "${internal[0]}"`);
  const allowed = allowedMoney(profile);
  for (const m of moneyIn(text)) {
    if (allowed.has(amount(m))) continue;
    const p = `The amount ${m.trim().replace(/,$/, "")} is not in the example, lesson points, insights or actions`;
    if (amount(m) >= 100) serious(p); else problems.add(p);
  }
  return { ok: !problems.size, problems: [...problems], compliance: [...compliance] };
}

export const MIN_WORDS = 360, MAX_WORDS = 520;
export const wordCount = (t: string) => t.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

export function structureCheck(text: string): { ok: boolean; problems: string[]; words: number } {
  const problems: string[] = [];
  const lines = text.split("\n").map((l) => l.trim());
  const at = DATA.headings.map((h) => lines.indexOf(h));
  DATA.headings.forEach((h) => {
    const count = lines.filter((l) => l === h).length;
    if (count !== 1) problems.push(`The heading "${h}" must appear once on its own line (found ${count})`);
  });
  const ordered = at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1]));
  if (!problems.length && !ordered) problems.push("The headings are out of order");
  if (at[0] !== 0) problems.push("The text must start with the first heading");
  if (lines.at(-1) !== DATA.bridge_line) problems.push(`The last line, on its own line, must be exactly: "${DATA.bridge_line}"`);
  const words = wordCount(text);
  if (words < MIN_WORDS || words > MAX_WORDS) problems.push(`The whole piece is ${words} words and must be ${MIN_WORDS} to ${MAX_WORDS}`);
  if (ordered) {
    const nums = lines.slice(at[1] + 1, at[2]).flatMap((l) => l.match(/^(\d+)[.)]\s/)?.[1] ?? []);
    if (nums.join() !== "1,2,3") problems.push(`The actions must be numbered 1 to 3 (found ${nums.join(", ") || "none"})`);
  }
  return { ok: !problems.length, problems, words };
}

/** Last line removed, lowercased, punctuation stripped, word 4-grams. */
export function fourGrams(text: string): Set<string> {
  const words = text.trim().split("\n").slice(0, -1).join(" ").toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(Boolean);
  const set = new Set<string>();
  for (let i = 0; i + 3 < words.length; i++) set.add(words.slice(i, i + 4).join(" "));
  return set;
}
export function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
export function maxSimilarity(text: string, others: string[]): number {
  const g = fourGrams(text);
  return others.reduce((m, o) => Math.max(m, jaccard(g, fourGrams(o))), 0);
}
export const SIMILARITY_LIMIT = 0.35;

export type Block = { kind: "heading" | "para"; text: string } | { kind: "item"; num: string; text: string };
// Guides written before the first part was dropped still have its heading, and their links still open.
const SHOWN_HEADINGS = new Set([...BRIEF_DATA.headings, ...DATA.headings]);
/** Splits the checked text for display. The page and the PDF both use this, so they show the same words. */
export function blocksFrom(text: string): Block[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((line): Block => {
    if (SHOWN_HEADINGS.has(line)) return { kind: "heading", text: line };
    const m = line.match(/^(\d+)[.)]\s+(.*)$/);
    return m ? { kind: "item", num: m[1], text: m[2] } : { kind: "para", text: line };
  });
}
