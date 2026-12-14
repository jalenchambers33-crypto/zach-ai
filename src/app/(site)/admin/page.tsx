import type { Metadata } from "next";
import { env } from "@/config/env";
import { isAdmin } from "@/lib/adminAuth";
import { getStore } from "@/lib/store";
import { Retry, TestRunner } from "./AdminTools";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function Admin({ searchParams }: { searchParams: Promise<{ wrong?: string }> }) {
  if (!env.adminPassword) return <main><h2>Admin is off</h2><p>Set ADMIN_PASSWORD to turn it on.</p></main>;
  if (!(await isAdmin())) {
    return (
      <main>
        <form method="post" action="/api/admin/login">
          <h2><label htmlFor="password">Admin password</label></h2>
          <input id="password" type="password" name="password" autoComplete="current-password" />
          {(await searchParams).wrong && <p className="err" role="alert">That password isn&apos;t right.</p>}
          <button className="btn">Sign in</button>
        </form>
      </main>
    );
  }
  const leads = await (await getStore()).list(300);
  return (
    <main className="admin">
      <h1>Leads</h1>
      <TestRunner />
      <p className="quiet" style={{ marginTop: 28 }}>{leads.length ? `Latest ${leads.length}. Open one to read its guide.` : "No leads yet."}</p>
      {leads.map((l) => (
        <details className="lead" key={l.id}>
          <summary>
            <span><strong>{l.firstName}</strong>{l.isTest && " (test)"}<small>{l.email}<br />{new Date(l.createdAt).toLocaleString("en-US")}</small></span>
            <span>{l.primaryLabel}<small>{l.secondaryLabel ? `Second: ${l.secondaryLabel}` : "No second diagnosis"}</small></span>
            <span>{l.leadType}</span>
            <span>{l.judge ? `Voice ${l.judge.voice}, value ${l.judge.value}, fit ${l.judge.fit}, accuracy ${l.judge.accuracy}` : "Not judged"}
              <small>Similarity {l.similarity?.toFixed(2) ?? "none"}, attempts {l.attempts.length}</small></span>
            <span>{l.status}{l.flagged && <span className="flag"> flagged</span>}</span>
          </summary>
          {l.flagReason && <p className="err">{l.flagReason}</p>}
          {l.error && <p className="err">{l.error}</p>}
          {!l.isTest && <p className="quiet">Email: {l.emailStatus ?? "waiting"}. Webhook: {l.webhookStatus ?? "waiting"}. SMS consent: {l.smsConsentAt ?? "no"}.</p>}
          {l.status !== "ready" && <Retry id={l.id} />}
          {l.output && <pre>{l.output}</pre>}
        </details>
      ))}
    </main>
  );
}
