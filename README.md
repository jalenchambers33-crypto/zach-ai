# Zach AI: Your 2027 Scaling Guide

A lead answers 18 questions, the server scores them, Claude writes a personal guide, the guide is checked and judged, and the lead gets it on screen and as a PDF by email.

## Run it

```
npm install
copy .env.example .env.local
npm run dev
```

Open http://localhost:3100. Admin is at /admin.

- `npm test`: every test that needs no API key
- `npm run test:live`: tests 3 to 7 from the brief, with the real API. Costs money. `LIVE_COUNT=3` makes it smaller.
- `npm run seed:demo`: prints links to a finished demo guide, no API key needed

## Before it goes live

1. Fill in `.env.local`. `.env.example` explains each value.
2. The SMS consent links to the app's own `/privacy` and `/terms` pages (`src/app/(site)/privacy`, `src/app/(site)/terms`, details in `src/config/legal.ts`). To use other pages, set `PRIVACY_POLICY_LINK` and `TERMS_LINK`.
3. Create a Postgres database (Supabase is fine), run `db/schema.sql`, and set `DATABASE_URL`.
4. Set up the Kit email, below.
5. Run `npm run test:live`, then the human read test in the brief.

## Kit

Kit sends the email from an automation. For each lead the app saves the fields `pdf_link`, `primary_diagnosis` and `lead_type`, adds the tags `Diagnosis: ...` and `Lead type: ...`, then adds the tag `2027 Scaling Guide`.

In Kit, make an automation that starts on the `2027 Scaling Guide` tag and sends the email in `delivery_email` in `src/config/data.json`. Put `{{ subscriber.pdf_link }}` where it says [PDF LINK], and the real video link where it says [YOUTUBE LINK]. Keep `{{ subscriber.first_name }}` as it is.

## Where things are

- `src/config/data.json`, `system-prompt.txt`, `judge-prompt.txt`: straight from the brief. `node scripts/extract-brief.mjs "<brief.txt>"` pulls them again if the brief changes.
- `src/config/brand.ts`: every color, for the page and the PDF
- `src/lib/scoring.ts`: scoring, profile, action picking, lead type
- `src/lib/checks.ts`: rule check, structure check, similarity
- `src/lib/generate.ts`: write, check, judge, retry
- `src/lib/pdf.ts`, `delivery.ts`, `store.ts`: PDF, email and webhook, storage

## Where this differs from the brief

- **Temperature 0.9 is not sent.** The API no longer accepts it.
- **The writer and the judge are both Claude Sonnet 5.5**, as in the brief. Opus was tried as the writer: in two 20-lead runs it passed no more guides than Sonnet (14 of 20 each) and took about twice the time and money. `WRITER_MODEL` changes the writer, `MODEL` both, and `WRITER_THINKING` how hard the writer thinks.
- **A guide is held, not sent, if every try contains an income-sized dollar figure Zach didn't give, or a guarantee.** The admin page shows it with a button to write it again. Any other failure is flagged and sent, as the brief says.
- **The dollar check also covers** amounts written like 10K or 10,000, and reads the reasons given with each action.
- **Rate limiting is in memory**, so it counts per server process.

## Changes after the first live run
- The brief's prompt never states the total length, and its section ranges add up to more than the 620-word limit. The app now adds the length and the allowed dollar amounts to the writer's message, after the profile JSON. The brief's own prompt text is unchanged.
- Retries now include the last draft. Each request is a fresh conversation, so the writer couldn't see what it was fixing.
- The judge kept failing the brief's own samples, so `src/config/judge-notes.txt` is now added after the brief's judge prompt. It lists what the writer was told to do and what each score means. The bar is still 8 on all four. `npx tsx scripts/judge-samples.ts` checks that both of Zach's samples pass and that broken versions fail (24 of 24 right on the last run).
- Last full live run: 17 of 20 random leads passed. The other 3 scored a 7 somewhere, so they are flagged and sent.
- `npx tsx scripts/sample-pdfs.ts` saves the latest live test guides as PDFs in `samples/`.
- `npx tsx scripts/check-key.ts` checks the API key without running any paid calls.

## Zach's class recordings

- `src/config/knowledge.json` holds teaching from 14 of Zach's mentorship class recordings: lessons, action steps, his stories and his own lines. `src/config/index.ts` adds it to the brief's data at startup, so `data.json` stays as the brief gave it.
- Each guide takes two of the brief's lessons plus at most one new one. With more new lessons per guide, the writer crammed and live runs scored lower (14 of 20 against 18 of 20 with the brief alone). With this mix, the last run passed 17 of 20.
- Actions can say what the lead must already have (`needs`: a store, ads running or sales), so a beginner never gets "open your last test". Answers decide what a lead has, in `hasOf` in `scoring.ts`.
- Only classes where students call the speaker Zach are credited to him or quoted. Paid methods, income and student results, health claims and advice to copy other people's ads were left out. Figures were checked against the transcripts.
- `knowledge/transcripts/` has the transcripts and `knowledge/notes/` the notes on each class, with timestamps. `npx tsx scripts/extract-knowledge.ts` makes notes for any new transcript, and `npx tsx scripts/check-knowledge.ts` runs the guide's rule check over every added line.
- `ZACH_KNOWLEDGE=off` runs on the brief's data alone, to compare live runs.

## CRM

- Leads go to your CRM through `WEBHOOK_URL`, and the CRM sends the guide email and the follow-ups. `docs/crm-webhook.md` has the setup, every field and the email wording.
- Besides the brief's fields, the webhook sends `lead_id`, `guide_status` (ready, held or error), `guide_link` (the guide on screen, never expires) and `pdf_link` (the PDF, 30 days). The links are only set when the guide is ready.
- Every lead is sent, including held guides and ones where writing failed. When one is written again from the admin page, the webhook goes out again with the links.
- `docs/form-questions.md` lists every question and the submit format, for anyone building a form of their own. `node scripts/form-questions.mjs` rebuilds it.
