/** Runs the guide's own rule check over every line in knowledge.json, so nothing in it would be flagged if the writer used it word for word. */
import knowledge from "../src/config/knowledge.json";
import { ruleCheck } from "../src/lib/checks";
import { score, randomAnswers } from "../src/lib/scoring";

const lines: string[] = [
  ...Object.values(knowledge.lessons).flat(),
  ...Object.values(knowledge.actions).flat().flatMap((a) => [a.text, a.why]),
  ...knowledge.examples.map((e) => e.text),
  ...knowledge.voice_quotes,
];
const base = score("knowledge-check", randomAnswers("knowledge-check")).profile;
let bad = 0;
for (const line of lines) {
  // Every line's own amounts count as allowed, as they would be when the line is in the profile.
  const r = ruleCheck(line, { ...base, lesson_points: [line] });
  const problems = r.problems.filter((p) => !/heading|word/i.test(p));
  if (problems.length) { bad++; console.log(`${problems.join("; ")}\n  ${line}\n`); }
}
console.log(bad ? `${bad} of ${lines.length} lines would be flagged` : `All ${lines.length} lines pass the rule check`);
