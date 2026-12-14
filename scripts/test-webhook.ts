/** Sends one made-up lead to WEBHOOK_URL in the real format, with a ready guide and links. Writes no guide and uses no AI. */
import "./load-env";
import { env } from "../src/config/env";
import { postWebhook, webhookPayload } from "../src/lib/delivery";
import type { Lead } from "../src/lib/store";

async function main() {
  if (!env.webhookUrl) throw new Error("Set WEBHOOK_URL first");
  const lead = {
    id: process.env.TEST_ID ?? `test-${Date.now()}`, viewToken: "test-token", status: "ready",
    firstName: process.env.TEST_NAME ?? "Test", email: process.env.TEST_EMAIL ?? "test@example.com", mobile: process.env.TEST_PHONE ?? "+15555550100", smsConsent: false,
    primaryLabel: "Testing and numbers", secondaryLabel: "Scaling", leadType: "Warm",
    budget: "$500 to $2,000", experience: "3 to 12 months", readiness: "Within the next 30 days",
    createdAt: new Date().toISOString(),
  } as Lead;
  console.log("Sending:", JSON.stringify(webhookPayload(lead), null, 1));
  console.log("Result:", await postWebhook(lead));
}
main();
