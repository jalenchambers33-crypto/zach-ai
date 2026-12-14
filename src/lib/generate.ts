import { DATA, JUDGE_PROMPT, SYSTEM_PROMPT } from "@/config";
import { callModel, type ModelFn } from "./anthropic";
import { allowedMoney, MAX_WORDS, maxSimilarity, normalizeOutput, ruleCheck, SIMILARITY_LIMIT, structureCheck } from "./checks";
import type { Profile } from "./scoring";

export interface JudgeScores { voice: number; value: number; fit: number; accuracy: number; issues: { text: string; why: string }[] }
export interface Attempt {
  n: number; text: string; words: number; rule: string[]; compliance: string[]; structure: string[];
  judge: JudgeScores | null; similarity: number; failedAt: "rule" | "structure" | "judge" | "similarity" | null;
}
export interface GenerationResult {
  text: string; attempts: Attempt[]; judge: JudgeScores | null; similarity: number;
  flagged: boolean; flagReason: string | null;
  /** False means it must not be sent to the lead. */
  compliant: boolean;
}

export const MAX_ATTEMPTS = 4; // the first try plus up to 3 regenerations, across all checks
const JUDGE_MIN = 8;
const lowest = (j: JudgeScores) => Math.min(j.voice, j.value, j.fit, j.accuracy);
export const judgePasses = (j: JudgeScores | null) => !!j && lowest(j) >= JUDGE_MIN;

export function parseJudge(raw: string): JudgeScores {
  const j = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  const num = (k: string): number => {
    if (typeof j[k] !== "number" || j[k] < 1 || j[k] > 10) throw new Error(`Judge gave no valid ${k} score`);
    return j[k];
  };
  return {
    voice: num("voice"), value: num("value"), fit: num("fit"), accuracy: num("accuracy"),
    issues: (Array.isArray(j.issues) ? j.issues : []).slice(0, 6).map((i: { text?: unknown; why?: unknown }) => ({ text: String(i?.text ?? ""), why: String(i?.why ?? "") })),
  };
}

async function judge(profile: Profile, output: string, model: ModelFn): Promise<JudgeScores> {
  const user = JSON.stringify({ voice_quotes: DATA.voice_quotes, samples: DATA.samples, profile, output });
  const ask = async () => parseJudge((await model("judge", JUDGE_PROMPT, user, 1400)).text);
  try { return await ask(); } catch { return ask(); } // one more go if the JSON was malformed
}

/**
 * Limits the checks enforce but the brief's prompt never tells the writer. Its section ranges add up to as much as 725 words
 * and the check stops at 620, so without this about half of all tries were thrown away for length.
 */
export function writerLimits(profile: Profile): string {
  const money = [...allowedMoney(profile)].sort((a, b) => a - b).map((n) => `$${n.toLocaleString("en-US")}`);
  return "LIMITS\nThe whole piece, headings included, is 500 to 580 words. Never go over 600. Stay in the lower half of each section's range.\n" +
    (money.length ? `The only money amounts you may write are ${money.join(", ")}. Do not write any other amount, including their budget.` : "Do not write any money amount, including their budget.");
}

/** Write, check, and regenerate up to 3 times. `stored` is every output already saved. */
export async function generateGuide(profile: Profile, stored: string[], model: ModelFn = callModel): Promise<GenerationResult> {
  const profileJson = JSON.stringify(profile); // written_answer stays a JSON string value
  const compare = [...stored, ...DATA.samples];
  const attempts: Attempt[] = [];
  const base = `${profileJson}\n\n${writerLimits(profile)}`;
  let note = "";
  // Every request is a fresh conversation, so a retry has to be shown the draft it is fixing.
  const revise = (text: string) => `\n\nYour last version, as a JSON string:\n${JSON.stringify(text)}\n\nKeep what works, change what is listed above, and return the whole piece again.`;

  for (let n = 1; n <= MAX_ATTEMPTS; n++) {
    const res = await model("writer", SYSTEM_PROMPT, note ? `${base}\n\n${note}` : base, 1400);
    const text = normalizeOutput(res.text);
    const rule = ruleCheck(text, profile), structure = structureCheck(text);
    const a: Attempt = {
      n, text, words: structure.words, rule: rule.problems, compliance: rule.compliance, structure: structure.problems,
      judge: null, similarity: maxSimilarity(text, compare), failedAt: null,
    };
    attempts.push(a);

    if (!rule.ok || !structure.ok) {
      a.failedAt = rule.ok ? "structure" : "rule";
      note = `Your last version had these problems. Fix all of them: ${[...rule.problems, ...structure.problems].join(". ")}.${structure.words > MAX_WORDS ? ` Cut at least ${structure.words - 560} words: drop whole sentences, do not just trim phrases.` : ""}${revise(text)}`;
      continue;
    }
    a.judge = await judge(profile, text, model);
    if (!judgePasses(a.judge)) {
      a.failedAt = "judge";
      note = `Avoid these phrases and the habits behind them: ${a.judge.issues.map((i) => `"${i.text}" (${i.why})`).join("; ")}${revise(text)}`;
      continue;
    }
    if (a.similarity >= SIMILARITY_LIMIT) {
      a.failedAt = "similarity";
      note = "Use a completely different opening, example, and sentence order.";
      continue;
    }
    return { text, attempts, judge: a.judge, similarity: a.similarity, flagged: false, flagReason: null, compliant: true };
  }

  // Nothing passed everything. Use the best try: compliance first, then rules, structure, similarity, judge scores.
  const rank = (a: Attempt) =>
    (a.compliance.length ? 0 : 10_000) + (a.rule.length ? 0 : 1000) + (a.structure.length ? 0 : 100) +
    (a.similarity < SIMILARITY_LIMIT ? 50 : 0) + (a.judge ? lowest(a.judge) : 0);
  const best = attempts.reduce((x, y) => (rank(y) > rank(x) ? y : x));
  const why = [
    ...best.rule, ...best.structure,
    ...(best.judge && !judgePasses(best.judge) ? ["judge below 8"] : []),
    ...(best.similarity >= SIMILARITY_LIMIT ? ["too similar to another guide"] : []),
  ].join("; ");
  return {
    text: best.text, attempts, judge: best.judge, similarity: best.similarity, flagged: true,
    flagReason: `No try passed every check. Used try ${best.n} of ${attempts.length}: ${why}`, compliant: !best.compliance.length,
  };
}
