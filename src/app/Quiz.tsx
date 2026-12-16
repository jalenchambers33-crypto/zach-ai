"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PublicQuestion } from "@/config";
import Waiting from "./Waiting";
import { cleanPhone } from "@/lib/phone";

const TOTAL = 18;
const part = (n: number) => (n <= 11 ? "Part 1: Finding, testing and scaling" : n <= 15 ? "Part 2: Where you are" : "Part 3: Where to send your guide");
const stepOf: Record<string, number> = { firstName: 16, email: 17, mobile: 18 };

/** Inside the lander's iframe: tell the lander page (public/embed.js) something. */
function tellLander(message: Record<string, unknown>) {
  if (window.parent === window) return;
  // Send only to the page that embedded us when the browser tells us which one it is.
  let target = "*";
  try { if (document.referrer) target = new URL(document.referrer).origin; } catch { /* keep "*" */ }
  window.parent.postMessage({ source: "zach-ai", ...message }, target);
}

export default function Quiz({ questions, consent, embed = false, confirmationUrl = "" }: { questions: PublicQuestion[]; consent: ReactNode; embed?: boolean; confirmationUrl?: string }) {
  const router = useRouter();
  const [step, setStep] = useState(embed ? 1 : 0); // the lander has its own intro, so the embed starts at question 1
  const [choices, setChoices] = useState<Record<number, number>>({});
  const [written, setWritten] = useState("");
  const [form, setForm] = useState({ firstName: "", email: "", mobile: "", smsConsent: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moving = useRef(false);

  useEffect(() => {
    moving.current = false;
    window.scrollTo(0, 0);
    if (embed) tellLander({ type: "step", step });
    if (step > 0 && !questions.find((q) => q.n === step)?.written && step < 16) heading.current?.focus({ preventScroll: true });
  }, [step, questions, embed]);

  // Keep the iframe on the lander exactly as tall as the current question.
  useEffect(() => {
    if (!embed) return;
    const send = () => tellLander({ type: "height", height: Math.ceil(document.documentElement.getBoundingClientRect().height) });
    const ro = new ResizeObserver(send);
    ro.observe(document.body);
    send();
    return () => ro.disconnect();
  }, [embed]);

  const go = (n: number) => { setErrors({}); setStep(n); };
  function choose(n: number, i: number) {
    if (moving.current) return; // a double tap must not skip a question
    moving.current = true;
    setChoices((c) => ({ ...c, [n]: i }));
    setTimeout(() => go(n + 1), 160);
  }

  async function submit() {
    setSending(true);
    setErrors({});
    const fail = (e: Record<string, string>) => { setErrors(e); setSending(false); };
    try {
      const res = await fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choices, written, ...form }) });
      const data = await res.json();
      if (res.ok) {
        if (confirmationUrl) { // the guide still gets written; it reaches them through the CRM's email
          // After the #, so it stays in the browser. The page uses it to ask when the email has really gone out.
          const url = `${confirmationUrl}#id=${encodeURIComponent(data.id)}&s=${encodeURIComponent(data.statusToken)}`;
          if (embed) tellLander({ type: "confirm", url });
          if (window.top === window) window.location.assign(url);
          else setTimeout(() => window.location.assign(url), 1500);
          return;
        }
        const path = `/result/${data.id}?t=${encodeURIComponent(data.token)}`;
        if (embed) tellLander({ type: "done", path }); // the lander opens the guide as a full page
        return router.push(path); // and if it doesn't, the guide shows here
      }
      const found: Record<string, string> = data.errors ?? { form: data.error };
      const first = Object.keys(found)[0];
      const to = stepOf[first] ?? (/^q\d+$/.test(first) ? Number(first.slice(1)) : TOTAL);
      setStep(to);
      fail(found);
    } catch { fail({ form: "That didn't go through. Check your connection and try again." }); }
  }

  if (sending) return <Waiting />;
  if (step === 0) {
    return (
      <main>
        <h1>Get your free 2027 Scaling Guide from Zach</h1>
        <p>Answer 18 quick questions. Zach AI uses your answers to build a plan made for you: what is holding you back, the route to take, and what to do next. It takes about 3 minutes.</p>
        <button className="btn" onClick={() => go(1)}>Start</button>
      </main>
    );
  }

  const q = questions.find((x) => x.n === step);
  const field = (name: "firstName" | "email" | "mobile", label: string, help: string | null, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <>
      <h2><label htmlFor={name}>{label}</label></h2>
      {help && <p className="quiet">{help}</p>}
      <input key={name} id={name} name={name} autoFocus value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? "err" : undefined} {...props} />
      {errors[name] && <p className="err" id="err" role="alert">{errors[name]}</p>}
    </>
  );
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim());

  return (
    <main>
      <div className="progress" role="progressbar" aria-label="Progress" aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={step}><i style={{ width: `${(step / TOTAL) * 100}%` }} /></div>
      <div className="meta"><span>{part(step)}</span><span>{step} of {TOTAL}</span></div>

      {q && !q.written && (
        <>
          <h2 ref={heading} tabIndex={-1} id="q" style={{ outline: "none" }}>{q.text}</h2>
          {q.help && <p className="quiet">{q.help}</p>}
          <div className="opts" role="radiogroup" aria-labelledby="q">
            {q.options.map((text, i) => <button key={`${q.n}-${i}`} className="opt" role="radio" aria-checked={choices[q.n] === i} onClick={() => choose(q.n, i)}>{text}</button>)}
          </div>
          {errors[`q${q.n}`] && <p className="err" role="alert">{errors[`q${q.n}`]}</p>}
        </>
      )}

      {q?.written && (
        <>
          <h2><label htmlFor="written">{q.text}</label></h2>
          {q.help && <p className="quiet">{q.help}</p>}
          <textarea id="written" value={written} maxLength={q.max_chars!} onChange={(e) => setWritten(e.target.value)} />
          <p className="quiet">{written.length} of {q.max_chars} characters</p>
          <button className="btn" onClick={() => go(step + 1)} disabled={!written.trim()}>Next</button>
          <button className="link" onClick={() => { setWritten(""); go(step + 1); }}>Skip this question</button>
        </>
      )}

      {step >= 16 && (
        <form noValidate onSubmit={(e) => { e.preventDefault(); if (step < TOTAL) go(step + 1); else submit(); }}>
          {step === 16 && field("firstName", "What is your first name?", null, { type: "text", autoComplete: "given-name", maxLength: 40 })}
          {step === 17 && field("email", "What is your email?", "Your guide goes here as a PDF.", { type: "email", autoComplete: "email", inputMode: "email", maxLength: 254 })}
          {step === 18 && (
            <>
              {field("mobile", "What is your mobile number?", "Outside the US or Canada? Start with + and your country code.", { type: "tel", autoComplete: "tel", inputMode: "tel", maxLength: 24 })}
              <label className="consent">
                <input type="checkbox" checked={form.smsConsent} onChange={(e) => setForm({ ...form, smsConsent: e.target.checked })} />
                <span>{consent}</span>
              </label>
              {errors.form && <p className="err" role="alert">{errors.form}</p>}
            </>
          )}
          <button className="btn" type="submit" disabled={(step === 16 && !form.firstName.trim()) || (step === 17 && !emailOk) || (step === TOTAL && !cleanPhone(form.mobile))}>{step < TOTAL ? "Next" : "Get my guide"}</button>
        </form>
      )}
      {!(embed && step === 1) && <button className="link back" onClick={() => go(step - 1)}>Back</button>}
    </main>
  );
}
