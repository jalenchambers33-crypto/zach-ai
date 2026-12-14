"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

async function post(url: string, body?: unknown) {
  try { return await (await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })).json(); }
  catch { return { error: "The request didn't finish." }; }
}

export function Retry({ id }: { id: string }) {
  const router = useRouter();
  const [state, setState] = useState("");
  return (
    <p>
      <button className="btn plain" disabled={state === "busy"} onClick={async () => { setState("busy"); const r = await post("/api/admin/retry", { id }); setState(r.error ?? ""); router.refresh(); }}>
        {state === "busy" ? "Writing a new guide" : "Write it again and send"}
      </button>
      {state && state !== "busy" && <span className="err"> {state}</span>}
    </p>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TestResult = Record<string, any>;

export function TestRunner() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<TestResult | null>(null);
  async function run() { setBusy(true); setRes(null); setRes(await post("/api/admin/test")); setBusy(false); router.refresh(); }
  return (
    <section>
      <button className="btn" onClick={run} disabled={busy}>{busy ? "Running, this can take 2 minutes" : "Run a test"}</button>
      {res && !res.profile && <p className="err" role="alert">{res.error}</p>}
      {res?.profile && (
        <div className="cols">
          <div><h2>Profile</h2><p className="quiet">Lead type (never sent to the model): {res.leadType}</p><pre>{JSON.stringify(res.profile, null, 2)}</pre></div>
          <div>
            <h2>Output</h2>
            <p className="quiet">{res.judge ? `Voice ${res.judge.voice}, value ${res.judge.value}, fit ${res.judge.fit}, accuracy ${res.judge.accuracy}. ` : ""}{res.similarity != null ? `Similarity ${res.similarity.toFixed(2)}. ` : ""}Attempts {res.attempts}. Status {res.status}.</p>
            {(res.flagReason || res.error) && <p className="err">{res.flagReason ?? res.error}</p>}
            <pre>{res.output}</pre>
          </div>
        </div>
      )}
    </section>
  );
}
