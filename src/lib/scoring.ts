import { BRIEF_DATA, DATA, question, type Action, type Budget, type Letter, type Need, type ProblemLetter } from "@/config";
import { rngFor } from "./random";

/** Chosen option index per question number (1-10 and 12-15). */
export type Choices = Record<number, number>;
export interface Answers { choices: Choices; written: string | null; firstName: string }
export type Intensity = "strong" | "clear" | "light";
export type LeadType = "Hot" | "Warm" | "Nurture";

/** The JSON sent to the model, in the shape the brief sets out. */
export interface Profile {
  first_name: string;
  primary: { label: string; intensity: Intensity };
  secondary: { label: string; intensity: Intensity } | null;
  facts: string[];
  strengths: string[];
  insights: string[];
  situation: { experience: string; budget: string; hours_per_week: string };
  written_answer: string | null;
  lesson_points: string[];
  route: { statement: string; actions: { text: string; why: string }[]; held_back: string[] };
  angle: { id: string; instruction: string };
  example: { name: string; text: string };
}

/** Everything the server knows. Only `profile` is ever sent to the model. */
export interface Scored {
  profile: Profile;
  primaryLetter: Letter;
  secondaryLetter: ProblemLetter | null;
  ratios: Record<ProblemLetter, number>;
  points: Record<ProblemLetter, number>;
  leadType: LeadType;
  budget: Budget;
  timeLow: boolean;
  readiness: string;
}

const RULES = DATA.scoring;
const optionText = (n: number, c: Choices) => question(n).options[c[n]].text;

export function intensityFor(ratio: number): Intensity {
  return ratio >= RULES.strong_min ? "strong" : ratio >= RULES.clear_min ? "clear" : "light";
}

export function cleanWritten(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const s = input.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/g, " ").trim();
  return Array.from(s).slice(0, 300).join("").trim() || null;
}

export function budgetOf(c: Choices): Budget {
  const t = optionText(13, c);
  return t === "Nothing right now" ? "none" : t === "Under $500" ? "small" : "test";
}

/** What this lead already has, from their answers: a store, ads running, sales. */
export function hasOf(c: Choices): Set<Need> {
  const has = new Set<Need>();
  if (optionText(9, c) !== "I do not have a store yet") has.add("store");
  const noAds = [7, 8].some((n) => optionText(n, c) === "I do not run ads yet") || optionText(1, c) === "I have not launched a product yet";
  if (!noAds) has.add("ads");
  if (["A product worked for a short time, then it died", "A product sells but my daily sales are stuck", "My store sells steadily and I want to push further"].includes(optionText(1, c))) has.add("sales");
  return has;
}

export function leadTypeOf(c: Choices): LeadType {
  const readiness = optionText(15, c);
  const ready = readiness === "Ready to start now" || readiness === "Within the next 30 days";
  // Options on questions 12 and 13 are in ascending order, so "or more" is an index comparison.
  if (ready && (c[13] >= 2 /* $500 to $2,000 */ || c[12] >= 3 /* 1 to 2 years */)) return "Hot";
  if (ready) return "Warm";
  if (readiness === "Not sure" && c[12] >= 2 /* 3 to 12 months */) return "Warm";
  return "Nurture";
}

/** Rules 1 to 4: points, ratios, primary (or S) and secondary. */
export function scoreLetters(c: Choices) {
  const points: Record<ProblemLetter, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
  let strengthCount = 0;
  for (const n of RULES.scored_questions) {
    const o = question(n).options[c[n]];
    if (o.letter) points[o.letter] += 1;
    if (o.strength) strengthCount += 1;
  }
  const ratios = Object.fromEntries(DATA.tie_order.map((l) => [l, points[l] / DATA.letters[l].max])) as Record<ProblemLetter, number>;
  // Array sort is stable, so starting from tie_order breaks ties by tie_order.
  const order = [...DATA.tie_order].sort((a, b) => ratios[b] - ratios[a]);
  const topRatio = ratios[order[0]];
  const solid = topRatio < RULES.solid_base_ratio_below
    || (strengthCount >= RULES.solid_base_if_strengths_at_least && topRatio < RULES.solid_base_if_strengths_ratio_below);
  const primary: Letter = solid ? "S" : order[0];
  const secondary = !solid && ratios[order[1]] >= RULES.secondary_min_ratio ? order[1] : null;
  return { points, ratios, topRatio, strengthCount, primary, secondary };
}

export function matchInsights(c: Choices) {
  return DATA.insights.filter((ins) => ins.when.every(([q, idxs]) => idxs.includes(c[q])));
}

export function pickActions(leadId: string, primary: Letter, secondary: ProblemLetter | null, budget: Budget, timeLow: boolean, has: Set<Need> = new Set(["store", "ads", "sales"])): Action[] {
  const rng = rngFor(leadId, "actions");
  const ok = (a: Action) => (a.funding === "any" || a.funding === budget) && !(timeLow && a.time === "high") && (!a.needs || has.has(a.needs));
  const candidates = DATA.actions[primary].filter(ok);
  // Not enough that fit: the second diagnosis, then the solid-base actions, then the basics of testing and picking,
  // which fit anyone. A lead with no sales gets those instead of scaling steps they can't take yet.
  for (const pool of [secondary, "S" as const, "B" as const, "A" as const]) {
    if (candidates.length >= 3) break;
    if (pool && pool !== primary) candidates.push(...DATA.actions[pool].filter((x) => ok(x) && !candidates.includes(x)));
  }
  const matched = candidates.filter((a) => a.funding === budget);
  const picked = matched.length ? [rng.pick(matched)] : [];
  picked.push(...rng.sample(candidates.filter((a) => !picked.includes(a)), 3 - picked.length));
  if (picked.length !== 3) throw new Error(`Could not pick 3 actions for ${primary}/${budget}`);
  return picked;
}

export function score(leadId: string, answers: Answers): Scored {
  const c = answers.choices;
  const s = scoreLetters(c);
  const { primary, secondary } = s;
  const chosen = RULES.scored_questions.map((n) => question(n).options[c[n]]);

  // Primary facts first, then secondary, then the rest. A Set because questions 7 and 8 can give the same fact ("You do not run ads yet.").
  const rank = (l: ProblemLetter | null) => (l && l === primary ? 0 : l && l === secondary ? 1 : 2);
  const facts = [...new Set([0, 1, 2].flatMap((r) => chosen.flatMap((o) => (o.fact && rank(o.letter) === r ? [o.fact] : []))))].slice(0, 8);

  const lessons = rngFor(leadId, "lessons");
  // The brief's lessons stay the backbone: two of them, plus one of the lessons added from Zach's classes when there
  // are any. More new lessons per guide made the writer cram, and live runs scored lower.
  const core = (l: Letter) => DATA.lessons[l].slice(0, BRIEF_DATA.lessons[l].length);
  const added = DATA.lessons[primary].slice(BRIEF_DATA.lessons[primary].length);
  const lesson_points = added.length ? [...lessons.sample(core(primary), 2), lessons.pick(added)] : lessons.sample(core(primary), 3);
  if (secondary) lesson_points.push(lessons.pick(core(secondary)));

  const written = cleanWritten(answers.written);
  const budget = budgetOf(c);
  const timeLow = optionText(14, c) === "Under 5";
  const angle = rngFor(leadId, "angle").pick(DATA.angles.filter((a) => written !== null || a.id !== "written"));
  const example = rngFor(leadId, "example").pick(DATA.examples.filter((e) => e.letters.includes(primary) || (secondary !== null && e.letters.includes(secondary))));

  const profile: Profile = {
    first_name: answers.firstName,
    primary: { label: DATA.letters[primary].label, intensity: primary === "S" ? "light" : intensityFor(s.topRatio) },
    secondary: secondary ? { label: DATA.letters[secondary].label, intensity: intensityFor(s.ratios[secondary]) } : null,
    facts,
    strengths: chosen.flatMap((o) => (o.strength ? [o.strength] : [])),
    insights: rngFor(leadId, "insights").sample(matchInsights(c), 2).map((i) => i.text),
    situation: { experience: optionText(12, c), budget: optionText(13, c), hours_per_week: optionText(14, c) },
    written_answer: written,
    lesson_points,
    route: {
      statement: DATA.letters[primary].route,
      actions: pickActions(leadId, primary, secondary, budget, timeLow, hasOf(c)).map(({ text, why }) => ({ text, why })),
      held_back: DATA.letters[primary].held_back,
    },
    angle: { id: angle.id, instruction: angle.instruction },
    example: { name: example.name, text: example.text },
  };
  return { profile, primaryLetter: primary, secondaryLetter: secondary, ratios: s.ratios, points: s.points, leadType: leadTypeOf(c), budget, timeLow, readiness: optionText(15, c) };
}

/** Random valid answers. */
export function randomAnswers(seed: string, firstName = "Sam"): Answers {
  const rng = rngFor(seed, "answers");
  const choices: Choices = {};
  for (const q of DATA.questions) if (!q.written) choices[q.n] = Math.floor(rng.next() * q.options.length);
  const written = rng.pick([
    "I keep killing products right before they might work.",
    "My ads get clicks but nobody buys and I can't tell why.",
    "I had one good month and then sales just dropped off.",
    "I don't know if it's the product or the ads.",
    null, null,
  ]);
  return { choices, written, firstName };
}

/** Stages a real lead can be in. Each fixes the answers that have to agree with each other. */
const STAGES: Choices[][] = [
  [{ 1: 0, 6: 5, 7: 4, 8: 4, 9: 5, 10: 5, 12: 0 }, { 1: 0, 6: 5, 7: 4, 8: 4, 9: 5, 10: 5, 12: 1 }], // not launched
  [{ 1: 1, 6: 5, 10: 5, 12: 1 }, { 1: 1, 6: 3, 10: 5, 12: 2 }], // launched, nothing has worked
  [{ 1: 2, 12: 2 }, { 1: 2, 12: 3 }], // had a winner that died
  [{ 1: 3, 12: 2 }, { 1: 3, 12: 3 }], // sells, but stuck
  [{ 1: 4, 12: 3 }, { 1: 4, 12: 4 }], // sells steadily
];

/** Random answers that hang together the way a real lead's do, so test guides aren't built on self-contradicting profiles. */
export function realisticAnswers(seed: string, firstName = "Sam"): Answers {
  const base = randomAnswers(seed, firstName);
  const rng = rngFor(seed, "stage");
  const c: Choices = { ...base.choices, ...rng.pick(rng.pick(STAGES)) };
  const below = (n: number) => Math.floor(rng.next() * n);
  if (c[1] >= 1) { // runs ads and has a store
    if (c[7] === 4) c[7] = below(4);
    if (c[8] === 4) c[8] = below(4);
    if (c[9] === 5) c[9] = below(5);
  }
  if (c[1] >= 2) { // has had a product that sold
    if (c[6] === 5) c[6] = below(5);
    if (c[10] === 5) c[10] = below(5);
  }
  if (c[1] <= 1 && (c[2] === 2 || c[2] === 5)) c[2] = 0; // nothing to scale or follow up yet
  if (c[1] === 0 && c[2] === 4) c[2] = 3; // no store visitors yet
  return { ...base, choices: c, written: c[1] === 0 ? null : base.written };
}
