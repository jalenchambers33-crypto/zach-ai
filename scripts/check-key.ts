// Is the API key accepted? Lists models, which is free. Run: npx tsx scripts/check-key.ts
import "./load-env";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/config/env";
try {
  const ids = (await new Anthropic().models.list({ limit: 100 })).data.map((m) => m.id);
  console.log(`Key accepted. ${env.model} available: ${ids.includes(env.model)}`);
} catch (e) { console.log("Key not accepted:", (e as Error).message); process.exit(1); }
