// Writes docs/zach-knowledge-base.md: everything Zach AI knows (the brief plus the recordings and the course), by area.
// Run: npx tsx scripts/export-knowledge.ts
import { writeFileSync } from "node:fs";
import { DATA } from "../src/config";

let o = "# Zach AI knowledge base\n\nEverything Zach AI uses to write guides: the original brief, Zach's class recordings and the BrandBuilt course, grouped by area.\n";
for (const [k, v] of Object.entries(DATA.letters)) {
  o += `\n## ${v.label}\n\n### Lessons\n\n${(DATA.lessons[k as "A"] ?? []).map((l) => `- ${l}`).join("\n")}\n`;
  o += `\n### Actions\n\n${(DATA.actions[k as "A"] ?? []).map((a) => `- ${a.text} _Why: ${a.why}_`).join("\n")}\n`;
  if (v.held_back.length) o += `\n### Paid members only (never taught for free)\n\n${v.held_back.map((h) => `- ${h}`).join("\n")}\n`;
}
o += `\n## Zach's stories and examples\n\n${DATA.examples.map((e) => `- **${e.name}:** ${e.text}`).join("\n")}\n`;
o += `\n## Lines in Zach's own words\n\n${DATA.voice_quotes.map((q) => `- "${q}"`).join("\n")}\n`;
o += `\n## How Zach talks\n\n${(Array.isArray(DATA.voice_rules) ? DATA.voice_rules : [String(DATA.voice_rules)]).map((r) => `- ${r}`).join("\n")}\n`;
writeFileSync("docs/zach-knowledge-base.md", o);
console.log(o.split(/\s+/).length, "words");
