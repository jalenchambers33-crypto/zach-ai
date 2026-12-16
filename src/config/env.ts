import { readFileSync } from "node:fs";
import path from "node:path";

// Every env var, including the TO BE SUPPLIED ones, with an obvious placeholder.
function v(name: string, fallback = ""): string {
  const val = process.env[name]?.trim();
  return val ? val : fallback;
}
const consentDefault = readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "src", "config", "sms-consent.txt"), "utf8").trim();

export const env = {
  /** The judge's model, as in the brief. */
  get model() { return v("MODEL", "claude-sonnet-5-5"); },
  get writerModel() { return v("WRITER_MODEL", this.model); }, // Sonnet: Opus passed no more guides in tests, at twice the cost and time
  /** "off" keeps the brief's setup. low | medium | high lets the writer plan first: slower, usually better. */
  get writerThinking() { return v("WRITER_THINKING", "off"); },

  get applyLink() { return v("APPLY_LINK", "https://brandbuiltmentorship.netlify.app/"); },
  get youtubeLink() { return v("YOUTUBE_LINK", "[YOUTUBE LINK TO BE SUPPLIED]"); },
  get webhookUrl() { return v("WEBHOOK_URL"); },
  get smsConsentText() { return v("SMS_CONSENT_TEXT", consentDefault); },
  /** Our own /privacy and /terms pages, unless another link is set. */
  get privacyPolicyLink() { return v("PRIVACY_POLICY_LINK", `${this.publicBaseUrl}/privacy`); },
  get termsLink() { return v("TERMS_LINK", `${this.publicBaseUrl}/terms`); },

  get emailProviderKey() { return v("EMAIL_PROVIDER_KEY"); }, // Kit v4 API key. Empty = local outbox file.
  get kitApiBase() { return v("KIT_API_BASE", "https://api.kit.com"); },
  /** Kit sequence that holds the guide email. When set, each lead is added to it directly, so the email goes out at once. */
  get kitSequenceId() { return v("KIT_SEQUENCE_ID").replace(/\D/g, ""); },
  get kitTriggerTag() { return v("KIT_TRIGGER_TAG", "2027 Scaling Guide"); },

  get databaseUrl() { return v("DATABASE_URL") || v("POSTGRES_URL"); }, // POSTGRES_URL: the name some hosts' database add-ons use
  /** After submit, send people here (your own "check your email" page) instead of showing the guide. Empty = show the guide. */
  get confirmationUrl() { const u = v("CONFIRMATION_URL"); return /^https:\/\//.test(u) ? u : ""; },
  get dataDir() { return v("DATA_DIR", ".data"); },
  get publicBaseUrl() { return v("PUBLIC_BASE_URL", "http://localhost:3100").replace(/\/+$/, ""); },
  get adminPassword() { return v("ADMIN_PASSWORD"); },
  get rateLimitPerHour() { return Number(v("RATE_LIMIT_PER_HOUR", "10")); },
  get signingSecret() {
    const s = v("SIGNING_SECRET");
    if (s) return s;
    // PDF links and admin sessions are signed with this, so a known default must never reach production.
    if (process.env.NODE_ENV === "production") throw new Error("SIGNING_SECRET must be set in production");
    return "dev-only-secret";
  },
};
