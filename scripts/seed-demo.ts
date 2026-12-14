// Adds a finished demo lead from one of Zach's samples, so the result page and PDF can be seen without an API key.
import "./load-env";
import { DATA } from "@/config";
import { env } from "@/config/env";
import { signedPdfUrl } from "@/lib/delivery";
import { makePdf } from "@/lib/pdf";
import { createLead } from "@/lib/pipeline";
import { getStore } from "@/lib/store";

const lead = await createLead({
  choices: { 1: 1, 2: 1, 3: 1, 4: 0, 5: 0, 6: 3, 7: 2, 8: 2, 9: 0, 10: 5, 12: 1, 13: 2, 14: 2, 15: 0 },
  written: "I keep killing products right before they might work", firstName: "Marcus", email: "demo@example.com", mobile: null, smsConsent: false,
}, { isTest: true });
const store = await getStore(), output = DATA.samples[0];
const pdf = await makePdf({ firstName: "Marcus", date: new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }), output, applyLink: env.applyLink });
await store.update(lead.id, { status: "ready", output, pdfLocation: await store.savePdf(lead.id, pdf.bytes) });
console.log(`${env.publicBaseUrl}/result/${lead.id}?t=${lead.viewToken}\n${signedPdfUrl(lead.id)}`);
process.exit(0);
