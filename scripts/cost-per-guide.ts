/** Writes a few guides for random leads and reports what each cost in tokens and dollars. LIVE_COUNT sets how many (default 5). */
import "./load-env";
import { generateGuide } from "../src/lib/generate";
import { usageLog } from "../src/lib/anthropic";
import { randomAnswers, score } from "../src/lib/scoring";

// Dollars per million tokens for Claude Sonnet 5.5. Cache writes are 1.25x input for the 5 minute cache.
const PRICE = { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 };
const n = Number(process.env.LIVE_COUNT ?? 5);
const costOf = (u: Record<string, unknown>) =>
  (Number(u.input_tokens ?? 0) * PRICE.input + Number(u.output_tokens ?? 0) * PRICE.output +
    Number(u.cache_read_input_tokens ?? 0) * PRICE.cacheRead + Number(u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite) / 1e6;

async function main() {
  let total = 0, tries = 0;
  const oneTry: number[] = [];
  for (let i = 1; i <= n; i++) {
    const id = `cost-${Date.now()}-${i}`;
    const start = usageLog.length;
    const result = await generateGuide(score(id, randomAnswers(id)).profile, []);
    const calls = usageLog.slice(start);
    const sum = (role: string) => calls.filter((c) => c.role === role).reduce((s, c) => s + costOf(c.usage), 0);
    const tok = (k: string) => calls.reduce((s, c) => s + Number(c.usage[k] ?? 0), 0);
    const writer = sum("writer"), judge = sum("judge"), cost = writer + judge;
    total += cost; tries += result.attempts.length;
    if (result.attempts.length === 1) oneTry.push(cost);
    console.log(`guide ${i}: ${result.attempts.length} tries, $${cost.toFixed(4)} (writer $${writer.toFixed(4)}, judge $${judge.toFixed(4)}); input ${tok("input_tokens")}, cache read ${tok("cache_read_input_tokens")}, cache write ${tok("cache_creation_input_tokens")}, output ${tok("output_tokens")}`);
  }
  const avgOne = oneTry.length ? ` One-try guides averaged $${(oneTry.reduce((a, b) => a + b, 0) / oneTry.length).toFixed(4)}.` : "";
  console.log(`\nAverage per guide: $${(total / n).toFixed(4)}. Per try: $${(total / tries).toFixed(4)}.${avgOne}`);
}
main();
