import raw from "./data.json";
import knowledge from "./knowledge.json";
import { readFileSync } from "node:fs";
import path from "node:path";

export type ProblemLetter = "A" | "B" | "C" | "D" | "E" | "F";
export type Letter = ProblemLetter | "S";
export type Budget = "none" | "small" | "test";

export interface Option { index: number; text: string; letter: ProblemLetter | null; fact: string | null; strength: string | null }
export interface Question { n: number; group: "build" | "qualify"; text: string; help: string | null; written: boolean; max_chars: number | null; options: Option[] }
/** What a lead must already have for an action to fit them. */
export type Need = "store" | "ads" | "sales";
export interface Action { text: string; why: string; funding: "any" | Budget; time: "any" | "low" | "high"; needs?: Need }
export interface Insight { id: string; when: [number, number[]][]; text: string }
export interface Example { name: string; text: string; letters: Letter[] }

export interface Data {
  letters: Record<Letter, { label: string; max: number; route: string; held_back: string[] }>;
  tie_order: ProblemLetter[];
  scoring: {
    secondary_min_ratio: number; solid_base_ratio_below: number; solid_base_if_strengths_at_least: number;
    solid_base_if_strengths_ratio_below: number; strong_min: number; clear_min: number; scored_questions: number[];
  };
  questions: Question[];
  actions: Record<Letter, Action[]>;
  insights: Insight[];
  lessons: Record<Letter, string[]>;
  angles: { id: string; instruction: string }[];
  examples: Example[];
  lead_rules: Record<string, string>;
  bridge_line: string;
  disclaimer: string;
  headings: string[];
  voice_quotes: string[];
  voice_rules: string[];
  samples: string[];
  ai_tell_words: string[];
  ai_tell_patterns: string[];
  delivery_email: { from: string; subject: string; preview: string; body: string };
}

interface Knowledge {
  action_needs: Record<string, Record<string, Need | string>>;
  lessons: Record<string, string[]>;
  replace_lessons: Record<string, Record<string, string>>;
  actions: Record<string, Action[]>;
  replace_actions: Record<string, Record<string, Partial<Action>>>;
  examples: Example[];
  voice_quotes: string[];
  headings: string[];
  samples: string[];
}

/**
 * data.json is the DATA JSON from the brief, unchanged. knowledge.json holds Zach's teaching added since, from his
 * class recordings. This merges the two, so everything else reads one DATA.
 */
export function mergeKnowledge(base: Data, k: Knowledge): Data {
  const d: Data = structuredClone(base);
  const letters = (o: object) => Object.keys(o).filter((x): x is Letter => !x.startsWith("_"));
  for (const l of letters(k.replace_lessons)) for (const [i, text] of Object.entries(k.replace_lessons[l])) {
    if (!d.lessons[l]?.[+i]) throw new Error(`knowledge.json replaces lesson ${l}${i}, which does not exist`);
    d.lessons[l][+i] = text;
  }
  for (const l of letters(k.replace_actions)) for (const [i, patch] of Object.entries(k.replace_actions[l])) {
    if (!d.actions[l]?.[+i]) throw new Error(`knowledge.json replaces action ${l}${i}, which does not exist`);
    Object.assign(d.actions[l][+i], patch);
  }
  for (const l of letters(k.action_needs)) for (const [i, need] of Object.entries(k.action_needs[l])) {
    if (i.startsWith("_")) continue;
    if (!d.actions[l]?.[+i]) throw new Error(`knowledge.json sets needs on action ${l}${i}, which does not exist`);
    d.actions[l][+i].needs = need as Need;
  }
  for (const l of letters(k.lessons)) d.lessons[l].push(...k.lessons[l]);
  for (const l of letters(k.actions)) d.actions[l].push(...k.actions[l]);
  d.examples.push(...k.examples);
  d.voice_quotes.push(...k.voice_quotes);
  // The guide no longer has the brief's first part, "What I see in your answers". Zach's samples match, because the writer copies their shape.
  d.headings = k.headings;
  d.samples = k.samples;
  return d;
}

/** The brief's data exactly as given, for the tests that check it. */
export const BRIEF_DATA = raw as unknown as Data;
/** ZACH_KNOWLEDGE=off runs on the brief's data alone, for comparing live runs. */
export const DATA = process.env.ZACH_KNOWLEDGE === "off" ? BRIEF_DATA : mergeKnowledge(BRIEF_DATA, knowledge as unknown as Knowledge);

export function question(n: number): Question {
  const q = DATA.questions.find((x) => x.n === n);
  if (!q) throw new Error(`No question ${n}`);
  return q;
}

const here = path.join(/*turbopackIgnore: true*/ process.cwd(), "src", "config");
export const SYSTEM_PROMPT = readFileSync(path.join(here, "system-prompt.txt"), "utf8");
/** The brief's judge prompt, unchanged, then notes on what the writer was told to do, so the judge doesn't mark that down. */
export const JUDGE_PROMPT = `${readFileSync(path.join(here, "judge-prompt.txt"), "utf8")}\n\n${readFileSync(path.join(here, "judge-notes.txt"), "utf8")}`;

/** What the browser may see: question and option text only. No letters, facts or strengths. */
export function publicQuestions() {
  return DATA.questions.map((q) => ({
    n: q.n, text: q.text, help: q.help, written: q.written, max_chars: q.max_chars, options: q.options.map((o) => o.text),
  }));
}
export type PublicQuestion = ReturnType<typeof publicQuestions>[number];
