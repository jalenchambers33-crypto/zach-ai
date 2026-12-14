// Cuts the prompts and DATA JSON out of the brief, byte for byte. Usage: node scripts/extract-brief.mjs "<path to brief>"
import { readFileSync, writeFileSync } from "node:fs";
const t = readFileSync(process.argv[2], "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
const between = (a, b) => {
  const i = t.indexOf(a); if (i < 0) throw new Error(`Missing: ${a}`);
  const s = i + a.length, e = b ? t.indexOf(b, s) : t.length; if (e < 0) throw new Error(`Missing: ${b}`);
  return t.slice(s, e).trim();
};
writeFileSync("src/config/system-prompt.txt", between("\nSYSTEM PROMPT (use exactly)\n", "\nJUDGE PROMPT (use exactly)\n"));
writeFileSync("src/config/judge-prompt.txt", between("\nJUDGE PROMPT (use exactly)\n", "\nSMS CONSENT TEXT\n"));
writeFileSync("src/config/sms-consent.txt", between("\nSMS CONSENT TEXT\n", "\nDATA JSON\n"));
const json = between("\nDATA JSON\n", null);
JSON.parse(json);
writeFileSync("src/config/data.json", json + "\n");
