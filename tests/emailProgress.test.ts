import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetKitCache, sendDeliveryEmail, statusToken } from "@/lib/delivery";
import { emailStage } from "@/lib/emailProgress";
import type { Lead } from "@/lib/store";

const T = Date.parse("2026-12-15T12:00:00Z"), at = (s: number) => new Date(T + s * 1000).toISOString();
const base = { id: "a", email: "a@example.com", firstName: "A", createdAt: at(0), status: "ready", emailStatus: "sent to Kit", emailStartedAt: at(30), kitSubscriberId: 7 } as Lead;
let last: string | null, asks: number, fail: boolean;
const stage = async (patch: Partial<Lead>, sec: number) => { const l = { ...base, ...patch }; return [await emailStage(l, async (p) => void Object.assign(l, p), T + sec * 1000), l] as const; };

beforeEach(() => {
  last = null; asks = 0; fail = false;
  vi.stubEnv("EMAIL_PROVIDER_KEY", "k"); vi.stubEnv("KIT_API_BASE", "https://kit.test"); vi.stubEnv("SIGNING_SECRET", "s".repeat(40));
  vi.stubGlobal("fetch", async () => { asks++; return Response.json(fail ? {} : { subscriber: { id: 7, stats: { last_sent: last } } }, { status: fail ? 429 : 200 }); });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("what the confirmation page is told", () => {
  it("is writing until the guide is handed to Kit", async () => {
    expect((await stage({ status: "pending", emailStatus: null }, 200))[0]).toBe("writing");
    expect((await stage({ emailStatus: null }, 40))[0]).toBe("writing");
    expect(asks).toBe(0);
  });
  it("never says sent because of time alone, or an older email", async () => {
    expect((await stage({}, 300))[0]).toBe("sending");
    last = at(-3600);
    expect((await stage({}, 300))[0]).toBe("sending");
    expect((await stage({}, 600))[0]).toBe("delayed");
  });
  it("says sent once Kit sent it and it had time to land, then stops asking Kit", async () => {
    last = at(50);
    const [first, l] = await stage({}, 55);
    expect(first).toBe("sending");
    expect((await stage(l, 70))[0]).toBe("sent");
    expect(asks).toBe(1);
  });
  it("asks Kit at most every 10 seconds and survives a Kit error", async () => {
    fail = true;
    const [s, l] = await stage({}, 60);
    expect(s).toBe("sending");
    await stage(l, 65); expect(asks).toBe(1);
    await stage(l, 71); expect(asks).toBe(2);
  });
  it("is honest about held, failed and repeat leads", async () => {
    expect((await stage({ status: "held" }, 60))[0]).toBe("delayed");
    expect((await stage({ status: "error" }, 60))[0]).toBe("delayed");
    expect((await stage({ emailStatus: "failed: Kit 500" }, 60))[0]).toBe("delayed");
    expect((await stage({ emailRepeat: true }, 60))[0]).toBe("repeat");
  });
  it("spots an address that was already in the sequence, and leaves new ones alone", async () => {
    vi.stubEnv("KIT_SEQUENCE_ID", "5");
    for (const [added, repeat] of [[at(-86400), true], [at(31), undefined]] as const) {
      resetKitCache();
      vi.stubGlobal("fetch", async () => Response.json({ tag: { id: 1 }, custom_field: { key: "x" }, subscriber: { id: 7, added_at: added } }));
      const got: Partial<Lead> = {};
      await sendDeliveryEmail(base, "https://pdf", async (p) => void Object.assign(got, p));
      expect(got.kitSubscriberId).toBe(7); expect(got.emailRepeat).toBe(repeat);
    }
  });
  it("gives each lead its own key", () => expect(statusToken("a")).not.toBe(statusToken("b")));
});
