import { describe, expect, it } from "vitest";
import { DATA, publicQuestions, question, type Letter } from "@/config";
import { matchInsights, randomAnswers, realisticAnswers, score, scoreLetters, type Choices } from "@/lib/scoring";
import { validateSubmission } from "@/lib/validate";

// Scores nothing except question 2, which always scores one letter (E here).
const base: Choices = { 1: 4, 2: 4, 3: 3, 4: 2, 5: 2, 6: 5, 7: 4, 8: 4, 9: 5, 10: 1, 12: 2, 13: 2, 14: 2, 15: 0 };
const make = (over: Choices = {}, written: string | null = null) => ({ choices: { ...base, ...over }, written, firstName: "Sam" });
const PROFILES: Record<Exclude<Letter, "S">, Choices> = {
  A: { 1: 1, 2: 0, 3: 1, 10: 5 },
  B: { 2: 1, 4: 0, 5: 0, 6: 3 },
  C: { 1: 3, 2: 2, 4: 4, 6: 0 },
  D: { 2: 3, 7: 1, 8: 0 },
  E: { 2: 4, 5: 3, 9: 0 },
  F: { 1: 2, 2: 5, 10: 0 },
};
const SOLID: Choices = { 1: 4, 2: 4, 3: 3, 4: 1, 5: 2, 6: 2, 7: 2, 8: 2, 9: 2, 10: 2 };

describe("test 1: scoring", () => {
  for (const [letter, over] of Object.entries(PROFILES)) {
    it(`${letter}: ${DATA.letters[letter as Letter].label}`, () => {
      const s = score(`one-${letter}`, make(over));
      expect(s.primaryLetter).toBe(letter);
      expect(s.ratios[letter as "A"]).toBe(1);
      expect(s.profile.primary).toEqual({ label: DATA.letters[letter as Letter].label, intensity: "strong" });
      expect(s.profile.route.statement).toBe(DATA.letters[letter as Letter].route);
      expect(s.profile.route.held_back).toEqual(DATA.letters[letter as Letter].held_back);
      const lead = DATA.questions.flatMap((q) => q.options).filter((o) => o.letter === letter).map((o) => o.fact);
      expect(lead).toContain(s.profile.facts[0]);
    });
  }
  it("S: five or more strengths and a top ratio under 0.4", () => {
    const s = score("solid", make(SOLID));
    expect(s.primaryLetter).toBe("S");
    expect(s.profile.primary).toEqual({ label: "Solid base", intensity: "light" });
    expect(s.profile.secondary).toBeNull();
    expect(s.profile.strengths.length).toBe(8);
    expect(s.profile.lesson_points).toHaveLength(3);
    for (const l of s.profile.lesson_points) expect(DATA.lessons.S).toContain(l);
    for (const a of s.profile.route.actions) expect(DATA.actions.S.map((x) => x.text)).toContain(a.text);
    expect(DATA.examples.find((e) => e.name === s.profile.example.name)!.letters).toContain("S");
  });
  it("S needs five strengths, and needs the top ratio under 0.4", () => {
    const four = scoreLetters({ ...base, 3: 3, 4: 1, 5: 2, 6: 5, 7: 2, 8: 4, 9: 5, 10: 4, 2: 0, 1: 4 });
    expect(four.strengthCount).toBe(4);
    expect(four.primary).not.toBe("S");
    const two = scoreLetters({ ...base, ...SOLID, 9: 0 }); // E 2 of 3
    expect(two.strengthCount).toBeGreaterThanOrEqual(5);
    expect(two.primary).toBe("E");
  });
  it("tie: B and C both at 0.5 goes to B by tie_order, C is second", () => {
    const s = score("tie", make({ 1: 3, 2: 1, 4: 0, 6: 0 }));
    expect([s.ratios.B, s.ratios.C]).toEqual([0.5, 0.5]);
    expect([s.primaryLetter, s.secondaryLetter]).toEqual(["B", "C"]);
    expect(s.profile.primary.intensity).toBe("clear");
    expect(s.profile.lesson_points).toHaveLength(4);
    expect(DATA.lessons.C).toContain(s.profile.lesson_points[3]);
  });
  it("no second diagnosis when the next ratio is under 0.4", () => {
    const s = score("solo", make(PROFILES.B));
    expect(s.secondaryLetter).toBeNull();
  });
  it("tests 1 and 6: no written answer gives null and never the written angle", () => {
    for (let i = 0; i < 300; i++) {
      const s = score(`nw${i}`, make(PROFILES.A, i % 2 ? null : "  \n "));
      expect(s.profile.written_answer).toBeNull();
      expect(s.profile.angle.id).not.toBe("written");
    }
    expect(new Set(Array.from({ length: 300 }, (_, i) => score(`w${i}`, make({}, "hi")).profile.angle.id)).size).toBe(5);
  });
  it("budget none and time low: exactly 3 different actions, none tagged high", () => {
    for (const [letter, over] of [...Object.entries(PROFILES), ["S", SOLID] as const]) for (let i = 0; i < 100; i++) {
      const s = score(`low-${letter}-${i}`, make({ ...over, 13: 0, 14: 0 }));
      expect([s.primaryLetter, s.budget, s.timeLow]).toEqual([letter, "none", true]);
      const acts = s.profile.route.actions.map((a) => DATA.actions[letter as Letter].find((x) => x.text === a.text)!);
      expect(new Set(acts.map((a) => a.text)).size).toBe(3);
      for (const a of acts) { expect(a.time).not.toBe("high"); expect(["any", "none"]).toContain(a.funding); }
      if (DATA.actions[letter as Letter].some((a) => a.funding === "none")) expect(acts.some((a) => a.funding === "none")).toBe(true);
    }
  });
  it("a budget-matched action is always included when the pool has one", () => {
    for (let i = 0; i < 50; i++) for (const [b, want] of [[0, "none"], [1, "small"], [2, "test"], [4, "test"]] as const) {
      const s = score(`b${i}`, make({ ...PROFILES.B, 13: b }));
      expect(s.profile.route.actions.some((a) => DATA.actions.B.find((x) => x.text === a.text)!.funding === want)).toBe(true);
    }
  });
  it("same lead ID repeats exactly; facts are capped at 8 with no repeats", () => {
    expect(score("x", make(PROFILES.C)).profile).toEqual(score("x", make(PROFILES.C)).profile);
    for (let i = 0; i < 300; i++) {
      const f = score(`f${i}`, randomAnswers(`f${i}`)).profile.facts;
      expect(f.length).toBeLessThanOrEqual(8);
      expect(new Set(f).size).toBe(f.length);
    }
  });
  it("a written answer is trimmed to 300 characters with control characters stripped", () => {
    const w = score("w", make({}, ` hi\u0000\u0007 there\n${"x".repeat(500)}`)).profile.written_answer!;
    expect(w.startsWith("hi there x")).toBe(true);
    expect(w.length).toBe(300);
  });
});

describe("test 2: the data agrees with itself", () => {
  it("every insight points at real questions and options", () => {
    for (const ins of DATA.insights) for (const [n, idxs] of ins.when) {
      expect(question(n).written).toBe(false);
      for (const i of idxs) expect(question(n).options[i]?.index, `${ins.id} Q${n}.${i}`).toBe(i);
    }
  });
  it("every insight can be triggered, and at most 2 are sent", () => {
    for (const ins of DATA.insights) expect(matchInsights({ ...base, ...Object.fromEntries(ins.when.map(([n, i]) => [n, i[0]])) })).toContain(ins);
    for (let i = 0; i < 300; i++) expect(score(`i${i}`, randomAnswers(`i${i}`)).profile.insights.length).toBeLessThanOrEqual(2);
  });
  it("each letter's max equals the number of questions that can score it", () => {
    for (const [l, v] of Object.entries(DATA.letters)) expect(DATA.questions.filter((q) => DATA.scoring.scored_questions.includes(q.n) && q.options.some((o) => o.letter === l)).length, l).toBe(v.max);
  });
});

describe("test 7: lead type", () => {
  it("Hot, Warm and Nurture follow the lead rules", () => {
    const t = (o: Choices) => score("lt", make(o)).leadType;
    expect(t({ 15: 0, 13: 2, 12: 0 })).toBe("Hot");
    expect(t({ 15: 1, 13: 0, 12: 3 })).toBe("Hot");
    expect(t({ 15: 1, 13: 1, 12: 2 })).toBe("Warm");
    expect(t({ 15: 3, 13: 4, 12: 2 })).toBe("Warm");
    expect(t({ 15: 3, 13: 4, 12: 1 })).toBe("Nurture");
    expect(t({ 15: 2, 13: 4, 12: 4 })).toBe("Nurture");
  });
  it("is never in the profile, and the profile has exactly the brief's keys", () => {
    for (let i = 0; i < 300; i++) {
      const s = score(`k${i}`, realisticAnswers(`k${i}`));
      expect(Object.keys(s.profile)).toEqual(["first_name", "primary", "secondary", "facts", "strengths", "insights", "situation", "written_answer", "lesson_points", "route", "angle", "example"]);
      expect(JSON.stringify(s.profile)).not.toMatch(/lead.?type|"(Hot|Warm|Nurture)"|ratio|readiness/i);
      expect(JSON.stringify(s.profile)).not.toContain(s.readiness);
    }
  });
  it("the browser's questions carry no letters, facts or strengths", () => {
    for (const q of publicQuestions()) { expect(Object.keys(q)).toEqual(["n", "text", "help", "written", "max_chars", "options"]); for (const o of q.options) expect(typeof o).toBe("string"); }
  });
});

describe("server validation", () => {
  const good = { choices: { ...base }, written: "", firstName: "Sam", email: "Sam@Example.com ", mobile: "5550101234", smsConsent: false };
  const errs = (o: object) => { const v = validateSubmission({ ...good, ...o }); return v.ok ? [] : Object.keys(v.errors).sort(); };
  it("needs a real mobile number", () => {
    for (const mobile of ["", "   ", null, undefined, 5550101234, "12", "555-0101", "0000000000", "555010123x"]) expect(errs({ mobile })).toEqual(["mobile"]);
    for (const mobile of ["(555) 010-1234", "+1 555 010 1234", "+47 2212 3456"]) expect(errs({ mobile })).toEqual([]);
  });
  it("texts stay their choice", () => {
    expect(validateSubmission(good)).toMatchObject({ value: { smsConsent: false } });
    expect(validateSubmission({ ...good, smsConsent: true, mobile: "(555) 010-1234" })).toMatchObject({ value: { smsConsent: true, mobile: "5550101234" } });
    expect(validateSubmission({ ...good, smsConsent: "yes", mobile: "5550101234" })).toMatchObject({ value: { smsConsent: false } });
  });
  it("rejects bad input", () => {
    expect(errs({ firstName: " ", email: "nope", mobile: "12" })).toEqual(["email", "firstName", "mobile"]);
    expect(errs({ firstName: "<b>x</b>" })).toEqual(["firstName"]);
    expect(errs({ choices: { ...base, 4: 99, 5: "1", 6: -1 }, written: 5 })).toEqual(["q11", "q4", "q5", "q6"]);
    expect(validateSubmission(null).ok).toBe(false);
  });
});

describe("actions fit what the lead already has", () => {
  it("never gives an action that needs a store, ads or sales the lead doesn't have, and always finds three", async () => {
    const { hasOf, randomAnswers, score } = await import("@/lib/scoring");
    const { DATA } = await import("@/config");
    const needOf = new Map(Object.values(DATA.actions).flat().map((a) => [a.text, a.needs]));
    let checked = 0, beginners = 0;
    for (let i = 0; i < 4000; i++) {
      const a = randomAnswers(`fit-${i}`);
      if (i % 2) { a.choices[1] = 0; a.choices[7] = 4; a.choices[8] = 4; a.choices[9] = 5; } // half are complete beginners
      const has = hasOf(a.choices);
      if (!has.size) beginners++;
      const s = score(`fit-${i}`, a);
      expect(s.profile.route.actions).toHaveLength(3);
      for (const act of s.profile.route.actions) {
        const need = needOf.get(act.text);
        if (need) expect(has.has(need), `${act.text} needs ${need}`).toBe(true);
      }
      checked++;
    }
    expect(checked).toBe(4000);
    expect(beginners).toBeGreaterThan(1500);
  });
});
