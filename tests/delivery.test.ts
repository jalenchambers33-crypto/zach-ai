import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DATA } from "@/config";
import { env } from "@/config/env";
import type { ModelFn } from "@/lib/anthropic";
import { blocksFrom } from "@/lib/checks";
import { STRUGGLES, maskPhone, renderDeliveryEmail, resetKitCache, sendDeliveryEmail, signedPdfUrl, verifyPdfSig, webhookPayload } from "@/lib/delivery";
import { APPLY_BOX_TEXT, BUILT_BY, makePdf, pdfFileName } from "@/lib/pdf";
import { createLead, runLead } from "@/lib/pipeline";
import { getStore, PgStore, type Lead, type Queryable } from "@/lib/store";
import type { Submission } from "@/lib/validate";

async function read(bytes: Uint8Array) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await getDocument({ data: new Uint8Array(bytes) }).promise;
  let text = ""; const links: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i);
    text += (await p.getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(" ") + " ";
    for (const a of await p.getAnnotations()) if (a.url) links.push(a.url);
  }
  return { text: text.replace(/\s+/g, " "), links, pages: doc.numPages };
}
const input = (output: string, firstName = "Marcus") => ({ firstName, date: "December 10, 2026", output, applyLink: env.applyLink });

describe("test 8: the PDF", () => {
  for (const [i, sample] of DATA.samples.entries()) it(`sample ${i + 1}: fits, selectable, same words as the page, working link`, async () => {
    const out = await makePdf(input(sample));
    mkdirSync(".data", { recursive: true });
    writeFileSync(`.data/sample-${i + 1}.pdf`, out.bytes);
    const r = await read(out.bytes);
    expect(r.pages).toBeLessThanOrEqual(2);
    expect(out.bodySize).toBe(11);
    expect(out.bytes.length).toBeLessThan(300 * 1024);
    expect(r.links).toEqual([env.applyLink]);
    const footer = `${DATA.disclaimer} ${BUILT_BY}`;
    expect(r.text.split(footer).length - 1).toBe(r.pages);
    const body = r.text.split(footer).join(" ").replace(/\s+/g, " ");
    for (const t of ["ZACH", "BrandBuilt", "Marcus's 2027 Scaling Guide", "Written for you on December 10, 2026", APPLY_BOX_TEXT, ...blocksFrom(sample).map((b) => b.text)]) expect(body).toContain(t);
  });
  it("the longest allowed guide still fits 2 pages at 10.5 points or more", async () => {
    const long = DATA.samples[0].replace("Where I'd start\n", `Where I'd start\n${"advertisements ".repeat(21)}`);
    const out = await makePdf(input(long, "Maximiliana-Alexandrina Constantinopoulos"));
    expect(out.pages).toBeLessThanOrEqual(2);
    expect(out.bodySize).toBeGreaterThanOrEqual(10.5);
  });
  it("names outside Western European letters don't break it", async () => {
    expect((await read((await makePdf(input(DATA.samples[0], "Nguyễn"))).bytes)).text).toContain("Nguyen's 2027 Scaling Guide");
    expect((await read((await makePdf(input(DATA.samples[0], "李"))).bytes)).text).toContain("Your 2027 Scaling Guide");
  });
  it("file name", () => expect(pdfFileName("Priya")).toBe("Zach - Priya 2027 Scaling Guide.pdf"));
});

describe("signed links", () => {
  const t0 = Date.UTC(2026, 11, 10), day = 86400_000;
  it("work for 30 days, for one lead only", () => {
    const u = new URL(signedPdfUrl("a", t0)), e = u.searchParams.get("exp"), s = u.searchParams.get("sig");
    expect(verifyPdfSig("a", e, s, t0 + 29.9 * day)).toBe(true);
    expect(verifyPdfSig("a", e, s, t0 + 30.1 * day)).toBe(false);
    expect(verifyPdfSig("b", e, s, t0)).toBe(false);
    expect(verifyPdfSig("a", String(Number(e) + 9), s, t0)).toBe(false);
    expect(verifyPdfSig("a", null, null)).toBe(false);
  });
});

describe("test 9: the delivery email", () => {
  it("has the PDF link, the YouTube link and the first name merge tag with no fallback", () => {
    vi.stubEnv("YOUTUBE_LINK", "https://youtu.be/example");
    const e = renderDeliveryEmail("https://x.test/p?a=1&b=$&");
    expect(e).toMatchObject({ from: "Zach from BrandBuilt", subject: "Your 2027 Scaling Guide is ready", preview: "Built from every answer you gave." });
    expect(e.body.startsWith("hey {{ subscriber.first_name }},\n")).toBe(true);
    expect(e.body).toContain("Open your guide: https://x.test/p?a=1&b=$&\n");
    expect(e.body.endsWith("P.S. Watch this next: https://youtu.be/example")).toBe(true);
    expect(e.body).not.toMatch(/\[[A-Z ]+\]/);
    vi.unstubAllEnvs();
  });
});

const submission: Submission = {
  choices: { 1: 1, 2: 1, 3: 1, 4: 0, 5: 0, 6: 3, 7: 2, 8: 2, 9: 0, 10: 5, 12: 1, 13: 2, 14: 2, 15: 0 },
  written: null, firstName: "Marcus", email: "marcus@example.com", mobile: "5550101234", smsConsent: true,
};

describe("Kit and the webhook", () => {
  let calls: { url: string; body: Record<string, unknown> }[];
  let failOn = "";
  beforeEach(() => {
    calls = []; failOn = ""; resetKitCache();
    vi.stubEnv("EMAIL_PROVIDER_KEY", "k"); vi.stubEnv("KIT_API_BASE", "https://kit.test");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      calls.push({ url, body });
      if (failOn && url.endsWith(failOn)) return Response.json({ errors: ["no"] }, { status: 422 });
      if (url.endsWith("/custom_fields")) return Response.json({ custom_field: { key: body.label } });
      if (url.endsWith("/v4/tags")) return Response.json({ tag: { id: body.name.length } });
      return Response.json({});
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const lead = { email: "a@b.co", firstName: "A", primaryLabel: "Scaling", leadType: "Hot" } as Lead;

  it("saves the link and tags first, and adds the tag that starts the email last", async () => {
    expect(await sendDeliveryEmail(lead, "https://pdf")).toBe("sent to Kit");
    expect(calls.find((c) => c.url.endsWith("/subscribers") && c.body.fields)!.body).toEqual({ email_address: "a@b.co", first_name: "A", fields: { pdf_link: "https://pdf", primary_diagnosis: "Scaling", lead_type: "Hot" } });
    expect(calls.filter((c) => c.url.endsWith("/v4/tags")).map((c) => c.body.name)).toEqual(["Diagnosis: Scaling", "Lead type: Hot", "2027 Scaling Guide"]);
    expect(calls.at(-1)!.url).toBe(`https://kit.test/v4/tags/${"2027 Scaling Guide".length}/subscribers`);
  });
  it("reports a Kit failure and doesn't start the email", async () => {
    failOn = "/v4/subscribers";
    expect(await sendDeliveryEmail(lead, "x")).toMatch(/^failed: Kit subscribers 422/);
    expect(calls.some((c) => c.url.includes("/tags"))).toBe(false);
  });
  it("webhook has the brief's fields, then the guide's status and links; phone numbers are masked in logs", () => {
    const brief = ["first_name", "email", "mobile", "sms_consent", "primary_label", "secondary_label", "lead_type", "budget", "experience", "readiness", "created_at"];
    expect(Object.keys(webhookPayload(lead))).toEqual([...brief, "lead_id", "guide_status", "guide_link", "pdf_link", "pain", "second_pain"]);
    const ready = webhookPayload({ ...lead, id: "abc", viewToken: "tok", status: "ready" } as Lead);
    expect(ready.guide_link).toMatch(/\/result\/abc\?t=tok$/);
    expect(verifyPdfSig("abc", new URL(ready.pdf_link!).searchParams.get("exp"), new URL(ready.pdf_link!).searchParams.get("sig"))).toBe(true);
    for (const status of ["held", "error", "pending"] as const) {
      const p = webhookPayload({ ...lead, id: "abc", viewToken: "tok", status } as Lead);
      expect([p.guide_status, p.guide_link, p.pdf_link]).toEqual([status, null, null]);
    }
    expect(webhookPayload({ ...lead, primaryLabel: "Scaling", secondaryLabel: null } as Lead)).toMatchObject({ pain: "Has sales but can't scale", second_pain: null });
    for (const l of Object.values(DATA.letters)) expect(STRUGGLES[l.label]).toBeTruthy();
    expect(maskPhone("+15550101234")).toBe("+*********34");
  });
});

describe("a lead from start to finish", () => {
  const score = '{"voice":9,"value":9,"fit":9,"accuracy":9,"issues":[]}';
  const guide = DATA.samples[0].split("\n").map((l) => DATA.headings.includes(l) || l === DATA.bridge_line ? l : l.replace(/\$[\d,]+/g, "some").replace(/[A-Za-z]{5,}/g, (w) => `${w.slice(0, 2)}q${w.slice(2)}`)).join("\n");
  const model = (text: string): ModelFn => async (role) => ({ text: role === "judge" ? score : text, stopReason: "end_turn" });
  it("local store: saves, delivers, keeps consent; holds a guide with an income figure; records errors", async () => {
    vi.stubEnv("DATA_DIR", mkdtempSync(".data/test-").replace(/\\/g, "/"));
    const log = vi.spyOn(console, "info").mockImplementation(() => {}), err = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("WEBHOOK_URL", "https://crm.test/hook");
    const hooks: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (url === "https://crm.test/hook") hooks.push(JSON.parse(String(init.body)));
      return new Response("{}", { status: 200 });
    });
    const store = await getStore();
    const a = await createLead(submission), b = await createLead({ ...submission, email: "b@example.com" }), c = await createLead(submission);
    await Promise.all([
      runLead(a.id, model(guide)),
      runLead(b.id, model(guide.replace("What BrandBuilt adds", "That gets you $10,000 a month.\nWhat BrandBuilt adds"))),
      runLead(c.id, async () => { throw new Error("overloaded"); }),
    ]);
    expect(await store.get(a.id)).toMatchObject({ status: "ready", flagged: false, output: guide, smsConsent: true, smsConsentText: expect.stringContaining("Reply STOP"), smsConsentAt: a.createdAt });
    expect((await read((await store.loadPdf(a.id))!)).text).toContain("Marcus's 2027 Scaling Guide");
    expect(await store.get(b.id)).toMatchObject({ status: "held", flagged: true, emailStatus: "not sent: guide is held" });
    expect(await store.get(c.id)).toMatchObject({ status: "error", error: "overloaded" });
    const outbox = readFileSync(`${env.dataDir}/outbox.jsonl`, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(outbox.map((m) => m.to)).toEqual(["marcus@example.com"]);
    expect(log.mock.calls.join()).not.toContain("5550101234");
    // Every lead reaches the CRM, and only a ready guide comes with links.
    const hookFor = (id: string) => hooks.find((h) => h.lead_id === id)!;
    expect(hookFor(a.id)).toMatchObject({ guide_status: "ready", guide_link: expect.stringContaining(`/result/${a.id}?t=`), pdf_link: expect.stringContaining(`/api/pdf/${a.id}?exp=`) });
    expect(hookFor(b.id)).toMatchObject({ guide_status: "held", guide_link: null, pdf_link: null });
    expect(hookFor(c.id)).toMatchObject({ guide_status: "error", guide_link: null, pdf_link: null });
    expect(await store.get(c.id)).toMatchObject({ webhookStatus: "sent (200)" });
    log.mockRestore(); err.mockRestore(); vi.unstubAllEnvs(); vi.unstubAllGlobals();
  });
  it("Postgres store: the schema and every query work", async () => {
    const db = new PGlite();
    await db.exec(readFileSync("db/schema.sql", "utf8"));
    const store = new PgStore(db as unknown as Queryable);
    const lead = { ...(await (await getStore()).list(1))[0], id: "pg-1", output: null };
    await store.insert(lead);
    await store.insert({ ...lead, id: "pg-2", output: "two" });
    expect(await store.get("pg-1")).toEqual(lead);
    await store.update("pg-1", { status: "ready", output: "one's \"text\"" });
    expect(await store.get("pg-1")).toMatchObject({ status: "ready", output: "one's \"text\"", email: lead.email });
    expect(await store.outputs("pg-1")).toEqual(["two"]);
    expect(await store.list(10)).toHaveLength(2);
    const pdf = new Uint8Array([37, 80, 0, 255]);
    await store.savePdf("pg-1", pdf); await store.savePdf("pg-1", pdf);
    expect(await store.loadPdf("pg-1")).toEqual(pdf);
    expect(await store.loadPdf("nope")).toBeNull();
    expect(await store.get("nope")).toBeNull();
  });
});
