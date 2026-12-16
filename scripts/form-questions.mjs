// Writes docs/form-questions.md: every question, its options and the submit format, for anyone building their own form.
// Run again after changing the questions: node scripts/form-questions.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const d = JSON.parse(readFileSync("src/config/data.json", "utf8"));
const consent = readFileSync("src/config/sms-consent.txt", "utf8").trim();
const code = "`";

let o = `# Zach AI questions, for building the form

18 steps: 15 questions, then first name, email and mobile. Show one question per step.

The form only collects answers. Scoring and writing happen on the Zach AI server, so the form must send the answers there as described in **Sending the answers** at the bottom. Do not score anything in the form.

Every question except 11 needs an answer. Answers are sent as the number shown next to each option (0, 1, 2...), not the text.

## Part 1: Finding, testing and scaling (questions 1 to 11)

`;
for (const q of d.questions) {
  if (q.n === 12) o += "## Part 2: Where you are (questions 12 to 15)\n\n";
  o += `### ${q.n}. ${q.text}\n`;
  if (q.help) o += `_${q.help}_\n`;
  o += "\n";
  if (q.written) o += `Free text, optional, up to ${q.max_chars} characters. Sent as ${code}written${code}.\n\n`;
  else o += q.options.map((x) => `- ${code}${x.index}${code} ${x.text}`).join("\n") + "\n\n";
}
o += `## Part 3: Where to send your guide

- **First name** (required). Letters only, up to 40 characters.
- **Email** (required).
- **Mobile number** (required). 10 digits or more, or a + country code and 8 or more. Keep the button off until there is one.
- **Text message consent checkbox** (optional, unchecked by default). Show it under the mobile field with this text:

> ${consent}

## Sending the answers

POST JSON to ${code}https://<zach-ai-address>/api/submit${code}:

${code.repeat(3)}json
{
  "choices": { "1": 0, "2": 3, "3": 1, "4": 1, "5": 2, "6": 2, "7": 2, "8": 2, "9": 0, "10": 3, "12": 2, "13": 2, "14": 3, "15": 0 },
  "written": "My ads get clicks but nobody buys",
  "firstName": "Sam",
  "email": "sam@example.com",
  "mobile": "+15551234567",
  "smsConsent": true
}
${code.repeat(3)}

- ${code}choices${code} maps each question number (1 to 10 and 12 to 15) to the option number picked.
- ${code}written${code} is the answer to question 11, or ${code}null${code} if skipped.
- ${code}mobile${code} is required. ${code}smsConsent${code} is their choice and can be false.

**Success (200):** ${code}{ "id": "...", "token": "..." }${code}. Send the person to ${code}https://<zach-ai-address>/result/<id>?t=<token>${code}. That page shows a loading screen, then their guide. The guide is emailed too.

**Something wrong (422):** ${code}{ "errors": { "q4": "Pick one answer.", "email": "That email doesn't look right." } }${code}. Keys are ${code}q1${code} to ${code}q15${code}, ${code}firstName${code}, ${code}email${code} and ${code}mobile${code}. Show each message next to its field.

**Too many tries (429):** ${code}{ "error": "..." }${code}. Show the message.

If the form is on a different domain from the Zach AI app, the app has to allow that domain to send to it. Tell us the domain.

The ready-made version of this form already exists. This one line, placed where the form should go, adds it to any page:

${code.repeat(3)}html
<script src="https://<zach-ai-address>/embed.js" async></script>
${code.repeat(3)}
`;
mkdirSync("docs", { recursive: true });
writeFileSync("docs/form-questions.md", o);
console.log("Wrote docs/form-questions.md");
