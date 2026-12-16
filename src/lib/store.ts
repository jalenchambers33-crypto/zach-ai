import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/config/env";
import type { Attempt, JudgeScores } from "./generate";
import type { Choices, LeadType, Profile } from "./scoring";

export interface Lead {
  id: string;
  viewToken: string; // lets the lead's own browser open the result page
  createdAt: string;
  status: "pending" | "ready" | "held" | "error";
  isTest: boolean;
  firstName: string;
  email: string;
  mobile: string | null;
  smsConsent: boolean;
  smsConsentAt: string | null;
  smsConsentText: string | null; // the exact wording they agreed to
  answers: Choices;
  writtenAnswer: string | null;
  profile: Profile;
  primaryLabel: string;
  secondaryLabel: string | null;
  leadType: LeadType;
  budget: string;
  experience: string;
  readiness: string;
  output: string | null; // the exact text that is on the page and in the PDF
  judge: JudgeScores | null;
  similarity: number | null;
  attempts: Attempt[];
  flagged: boolean;
  flagReason: string | null;
  pdfLocation: string | null;
  emailStatus: string | null;
  // For the confirmation page. Optional, because leads saved before this existed don't have them.
  emailStartedAt?: string | null; // when we asked Kit to send the guide email
  emailSentAt?: string | null; // when Kit says it sent it
  emailRepeat?: boolean; // this address already had the guide email, so Kit won't send it again
  emailCheckedAt?: string | null; // when we last asked Kit
  kitSubscriberId?: number | null;
  webhookStatus: string | null;
  error: string | null;
}

export interface Store {
  insert(lead: Lead): Promise<void>;
  update(id: string, patch: Partial<Lead>): Promise<void>;
  get(id: string): Promise<Lead | null>;
  list(limit: number): Promise<Lead[]>;
  /** Every stored output except this lead's own, for the similarity check. */
  outputs(excludeId: string): Promise<string[]>;
  /** PDFs are private: they are only reachable through a signed link. Returns the location. */
  savePdf(id: string, bytes: Uint8Array): Promise<string>;
  loadPdf(id: string): Promise<Uint8Array | null>;
}

/** Local files, for development without a database. */
export class FileStore implements Store {
  private chain: Promise<unknown> = Promise.resolve();
  private dir = path.join(/*turbopackIgnore: true*/ process.cwd(), env.dataDir);
  private file = path.join(this.dir, "leads.json");
  private pdfPath = (id: string) => path.join(this.dir, "pdfs", `${id.replace(/[^A-Za-z0-9_-]/g, "")}.pdf`);

  private async read(): Promise<Lead[]> {
    try { return JSON.parse(await readFile(this.file, "utf8")); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return []; throw e; }
  }
  /** One change at a time, so two leads finishing together can't overwrite each other. */
  private change(fn: (all: Lead[]) => void): Promise<void> {
    const run = this.chain.then(async () => {
      const all = await this.read();
      fn(all);
      await mkdir(this.dir, { recursive: true });
      await writeFile(this.file + ".tmp", JSON.stringify(all));
      await rename(this.file + ".tmp", this.file);
    });
    this.chain = run.catch(() => undefined);
    return run;
  }
  insert(lead: Lead) { return this.change((all) => { all.push(lead); }); }
  update(id: string, patch: Partial<Lead>) { return this.change((all) => { const l = all.find((x) => x.id === id); if (l) Object.assign(l, patch); }); }
  async get(id: string) { return (await this.read()).find((l) => l.id === id) ?? null; }
  async list(limit: number) { return (await this.read()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit); }
  async outputs(excludeId: string) { return (await this.read()).flatMap((l) => (l.output && l.id !== excludeId ? [l.output] : [])); }
  async savePdf(id: string, bytes: Uint8Array) {
    await mkdir(path.join(this.dir, "pdfs"), { recursive: true });
    await writeFile(this.pdfPath(id), bytes);
    return `${env.dataDir}/pdfs/${id}.pdf`;
  }
  async loadPdf(id: string) { try { return new Uint8Array(await readFile(this.pdfPath(id))); } catch { return null; } }
}

export interface Queryable { query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> }

/** Postgres (Supabase works). Schema in db/schema.sql. PDFs live in the database too, so hosts without a disk are fine. */
export class PgStore implements Store {
  constructor(private db: Queryable) {}
  async insert(l: Lead) {
    await this.db.query(
      "insert into leads (id, created_at, email, lead_type, primary_label, is_test, data) values ($1,$2,$3,$4,$5,$6,$7::jsonb)",
      [l.id, l.createdAt, l.email, l.leadType, l.primaryLabel, l.isTest, JSON.stringify(l)],
    );
  }
  async update(id: string, patch: Partial<Lead>) { await this.db.query("update leads set data = data || $2::jsonb where id = $1", [id, JSON.stringify(patch)]); }
  async get(id: string) { return ((await this.db.query("select data from leads where id = $1", [id])).rows[0]?.data as Lead) ?? null; }
  async list(limit: number) { return (await this.db.query("select data from leads order by created_at desc limit $1", [limit])).rows.map((r) => r.data as Lead); }
  async outputs(excludeId: string) {
    return (await this.db.query("select data->>'output' as output from leads where data->>'output' is not null and id <> $1", [excludeId])).rows.map((r) => r.output as string);
  }
  async savePdf(id: string, bytes: Uint8Array) {
    await this.db.query("insert into guide_pdfs (lead_id, pdf) values ($1, $2) on conflict (lead_id) do update set pdf = excluded.pdf", [id, Buffer.from(bytes)]);
    return `guide_pdfs/${id}`;
  }
  async loadPdf(id: string) {
    const pdf = (await this.db.query("select pdf from guide_pdfs where lead_id = $1", [id])).rows[0]?.pdf as Uint8Array | undefined;
    return pdf ? new Uint8Array(pdf) : null;
  }
}

/** Same as db/schema.sql, so a new database needs no setup by hand. */
const SCHEMA = `
create table if not exists leads (
  id text primary key, created_at timestamptz not null default now(), email text not null, lead_type text not null,
  primary_label text not null, is_test boolean not null default false, data jsonb not null);
create index if not exists leads_created_at_idx on leads (created_at desc);
create index if not exists leads_email_idx on leads (email);
create table if not exists guide_pdfs (lead_id text primary key references leads (id) on delete cascade, pdf bytea not null);
alter table leads enable row level security;
alter table guide_pdfs enable row level security;`;

let store: Promise<Store> | null = null;
export function getStore(): Promise<Store> {
  store ??= (async () => {
    if (!env.databaseUrl) return new FileStore();
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: env.databaseUrl, max: 5 });
    await pool.query(SCHEMA); // creates the tables on first use; safe to run again
    return new PgStore(pool);
  })();
  store.catch(() => { store = null; });
  return store;
}
