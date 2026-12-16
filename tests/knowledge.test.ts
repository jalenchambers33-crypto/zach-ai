import { describe, expect, it } from "vitest";
import { BRIEF_DATA, DATA, mergeKnowledge } from "@/config";
import knowledge from "@/config/knowledge.json";

describe("Zach's added teaching", () => {
  it("keeps every lesson, action and example from the brief and adds the new ones after them", () => {
    for (const l of Object.keys(BRIEF_DATA.lessons) as (keyof typeof BRIEF_DATA.lessons)[]) {
      expect(DATA.lessons[l].slice(0, BRIEF_DATA.lessons[l].length)).toEqual(BRIEF_DATA.lessons[l]);
      expect(DATA.actions[l].slice(0, BRIEF_DATA.actions[l].length).map((a) => a.text)).toEqual(BRIEF_DATA.actions[l].map((a) => a.text));
    }
    expect(DATA.examples.length).toBe(BRIEF_DATA.examples.length + knowledge.examples.length);
    expect(DATA.voice_quotes.slice(0, BRIEF_DATA.voice_quotes.length)).toEqual(BRIEF_DATA.voice_quotes);
  });

  it("doesn't change the brief's data in memory", () => {
    expect(BRIEF_DATA.actions.C[0].needs).toBeUndefined();
    expect(DATA.actions.C[0].needs).toBe("sales");
  });

  it("refuses to change a lesson or action that doesn't exist", () => {
    const empty = { action_needs: {}, lessons: {}, replace_lessons: {}, actions: {}, replace_actions: {}, examples: [], voice_quotes: [], headings: [], samples: [] };
    expect(() => mergeKnowledge(BRIEF_DATA, { ...empty, action_needs: { A: { "99": "ads" } } })).toThrow(/A99/);
    expect(() => mergeKnowledge(BRIEF_DATA, { ...empty, replace_lessons: { B: { "40": "x" } } })).toThrow(/B40/);
  });
});
