# Zach AI → CRM

When someone finishes the quiz, Zach AI sends their info to the CRM. The CRM sends the emails.

## Setup

1. Make an inbound webhook in the CRM. Send us its URL.
2. Make a workflow that starts on that webhook. If `guide_status` is `ready`, send the guide email with `pdf_link`.
3. Take the quiz once and check the contact shows up.

## What you'll get

```json
{
  "first_name": "Sam",
  "email": "sam@example.com",
  "mobile": "+15551234567",
  "sms_consent": true,
  "primary_label": "Testing and numbers",
  "lead_type": "Warm",
  "pain": "Doesn't know when to kill or keep a test",
  "guide_status": "ready",
  "pdf_link": "https://...",
  "guide_link": "https://..."
}
```

There are a few more fields (budget, experience, readiness). Map whatever's useful.

- `pain` is their main ecom struggle, one of 7. Use it to pick their follow-up emails (see pain-score.md).
- Only text people when `sms_consent` is `true`.
- `lead_type` is Hot, Warm or Nurture. It's for us, so never show it to the lead.
- If `guide_status` isn't `ready`, don't send the guide email. We'll fix it, and the webhook will come again with `ready`.
- `pdf_link` works for 30 days. For emails sent later, use `guide_link`.

## Guide email

Subject: Your 2027 Scaling Guide is ready

> hey {first name},
>
> Your 2027 Scaling Guide is ready. It's built from the answers you gave, so it's about your store and nobody else's.
>
> It covers what's holding you back, where to start, and three things to do right away. Then it shows what BrandBuilt adds.
>
> Read it now and do the first action today.
>
> Open your guide: {pdf_link}
>
> Zach
>
> P.S. Watch this next: {YouTube link}
