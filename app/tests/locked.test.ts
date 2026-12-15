import { describe, expect, it } from "vitest";
import { builtInResponse } from "@/lib/coach";
import { assembleHypothesis } from "@/lib/hypothesis";
import { asSlot, contentWords, deciderName, isLightEdit, isLocked } from "@/lib/locked";
import { decisionsDigest, firstPick, newSprint, uid } from "@/lib/sprint";

const CUSTOMER = "People looking for a place to eat or drink through TikTok and Instagram (Sacramento, San Diego, San Francisco are the live cities)";
const PROBLEM =
  "To pick a place they switch between TikTok, Instagram, Google Maps, saved folders, ratings and checking if it's open now. Closish puts all of that in one place so they find places a lot faster.";

function lockedSprint() {
  const s = newSprint("Closish");
  s.setup.decider = "Nick";
  s.setup.locked = { customer: CUSTOMER, problem: PROBLEM };
  // A narrower note that someone (or a rival) picked on the board anyway.
  const id = uid("n");
  s.boards.customer.notes.push({ id, text: "People who save food spots every week and lose them at dinnertime", source: "rival", votes: 3 });
  s.boards.customer.picked = [id];
  return s;
}

describe("locked Decider input", () => {
  it("wins over any picked note, word for word", () => {
    const s = lockedSprint();
    expect(isLocked(s, "customer")).toBe(true);
    expect(firstPick(s, "customer")).toBe(CUSTOMER);
    expect(firstPick(s, "problem")).toBe(PROBLEM);
  });

  it("is unlocked when empty, and the board decides", () => {
    const s = lockedSprint();
    s.setup.locked = { customer: "  " };
    expect(isLocked(s, "customer")).toBe(false);
    expect(firstPick(s, "customer")).toMatch(/save food spots/);
  });

  it("tells every later model call it's the Decider's words and not to narrow them", () => {
    const d = decisionsDigest(lockedSprint());
    expect(d).toContain(`Customer (set by the Decider: use exactly as written, never narrow it to a segment): ${CUSTOMER}`);
    expect(d).toContain("Problem (set by the Decider");
  });

  it("gets no rivals and no pushback on a locked board", () => {
    const r = builtInResponse({ task: "rivals", board: "customer", notes: [{ id: "x", text: "users" }], digest: "", locked: true });
    expect(r.rivals).toEqual([]);
    expect(r.pushback).toEqual([]);
  });

  it("puts the Decider's words in the hypothesis with light grammar only", () => {
    const h = assembleHypothesis(lockedSprint());
    expect(h.longSlots.customer).toBe(asSlot(CUSTOMER));
    // The short sentence drops the Decider's aside, which is still a light edit of their words.
    expect(h.slots.customer).toBe("people looking for a place to eat or drink through TikTok and Instagram");
    expect(h.slots.customer.startsWith("people looking for a place to eat or drink through TikTok and Instagram")).toBe(true);
    expect(h.slots.problem).toBe("to pick a place they switch between TikTok, Instagram, Google Maps, saved folders, ratings and checking if it's open now");
  });

  it("accepts a grammar-only rewrite of a locked slot", () => {
    const s = lockedSprint();
    s.hypothesis.overrides.problem = "switching between TikTok, Instagram, Google Maps, saved folders, ratings and checking if it's open now to pick a place";
    s.hypothesis.overrides.customer = "people in Sacramento, San Diego and San Francisco looking for a place to eat or drink through TikTok and Instagram";
    const h = assembleHypothesis(s);
    expect(h.rejected).toEqual([]);
    expect(h.slots.problem).toMatch(/^switching between/);
  });

  it("refuses an override that narrows or replaces the Decider's words", () => {
    const s = lockedSprint();
    s.hypothesis.overrides.customer = "people who save food spots from TikTok and Instagram every week";
    s.hypothesis.overrides.problem = "losing the spots they saved when it's time to eat";
    const h = assembleHypothesis(s);
    expect(h.rejected.sort()).toEqual(["customer", "problem"]);
    expect(h.longSlots.customer).toBe(asSlot(CUSTOMER));
    // The short sentence drops the Decider's aside, which is still a light edit of their words.
    expect(h.slots.customer).toBe("people looking for a place to eat or drink through TikTok and Instagram");
  });

  it("isLightEdit: keeps every content word, allows word forms, at most one new word", () => {
    expect(isLightEdit("They switch apps to pick a place.", "switching apps to pick a place")).toBe(true);
    expect(isLightEdit("People looking for food", "people looking for food every single week")).toBe(false);
    expect(isLightEdit("People looking for food on TikTok", "people looking for food")).toBe(false);
    expect(contentWords("Food (in three cities)")).toEqual(["food"]);
  });

  it("names the Decider without the note in brackets", () => {
    const s = newSprint("x");
    s.setup.decider = "Nick (picks made by Claude as a stand-in, for review)";
    expect(deciderName(s)).toBe("Nick");
  });
});
