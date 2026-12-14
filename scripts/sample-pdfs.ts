// Saves Zach's two samples and the latest live test guides as PDFs in samples/. Run: npx tsx scripts/sample-pdfs.ts
import "./load-env";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { DATA } from "@/config";
import { env } from "@/config/env";
import { makePdf } from "@/lib/pdf";

mkdirSync("samples", { recursive: true });
const date = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const save = async (file: string, firstName: string, output: string) => {
  const { bytes } = await makePdf({ firstName, date, output, applyLink: env.applyLink });
  writeFileSync(`samples/${file}.pdf`, bytes);
  console.log(file, bytes.length);
};
await save("Zach sample 1 - Marcus", "Marcus", DATA.samples[0]);
await save("Zach sample 2 - Priya", "Priya", DATA.samples[1]);
const live = JSON.parse(readFileSync(".data/live-results.json", "utf8")).filter((r: { id: string }) => r.id.startsWith("live-"));
live.sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id));
for (const r of live) {
  const j = r.judge;
  await save(`Claude guide ${r.id.slice(5)} - ${r.profile.first_name}`, r.profile.first_name, r.text);
  console.log("  ", r.profile.primary.label, j && [j.voice, j.value, j.fit, j.accuracy].join("/"), "\n", r.text.slice(0, 700));
}
