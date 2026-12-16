import { kit } from "./delivery";
import type { Lead } from "./store";

/**
 * What the confirmation page may know. "sent" means Kit reports an email went to this person after we asked for the
 * guide email. Kit has no "arrived in the inbox" signal, so we also wait a few seconds for it to land.
 */
export type Stage = "writing" | "sending" | "sent" | "repeat" | "delayed";

const CHECK_EVERY = 10_000; // Kit allows 120 calls a minute for everything, so each lead asks at most this often
const LANDING_TIME = 15_000;
const GIVE_UP = 8 * 60_000; // after this the page says it's taking longer, rather than claiming it's there

export async function emailStage(lead: Lead, save: (p: Partial<Lead>) => Promise<void>, now = Date.now()): Promise<Stage> {
  if (lead.status === "held" || lead.status === "error") return "delayed"; // a person has to look at it first
  const age = now - Date.parse(lead.createdAt);
  if (lead.status === "pending" || !lead.emailStatus) return age > GIVE_UP ? "delayed" : "writing";
  if (!lead.emailStatus.startsWith("sent to Kit")) return "delayed";
  if (lead.emailRepeat) return "repeat";
  let sentAt = lead.emailSentAt ?? null;
  if (!sentAt && lead.kitSubscriberId && lead.emailStartedAt && now - Date.parse(lead.emailCheckedAt ?? "1970-01-01") >= CHECK_EVERY) {
    await save({ emailCheckedAt: new Date(now).toISOString() });
    try {
      const last = (await kit(`subscribers/${lead.kitSubscriberId}/stats`)).subscriber?.stats?.last_sent;
      // Kit's times can be whole seconds, so allow a couple of seconds either way.
      if (last && Date.parse(last) >= Date.parse(lead.emailStartedAt) - 2_000) {
        await save({ emailSentAt: (sentAt = last) });
        console.info(`[lead ${lead.id}] email asked for ${lead.emailStartedAt}, Kit sent it ${last}, seen ${new Date(now).toISOString()}`);
      }
    } catch (e) { console.warn(`[lead ${lead.id}] email check: ${(e as Error).message}`); } // ask again next time
  }
  if (sentAt) return now - Date.parse(sentAt) >= LANDING_TIME ? "sent" : "sending";
  return age > GIVE_UP ? "delayed" : "sending";
}
