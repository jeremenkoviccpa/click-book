import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { builtInRivals, localPushback, looksLikeFeature, RULES } from "@/lib/coach";
import { applyDeciderPicks, checkPicks, decisionPoints, isDecided, isPicksFile, picksFile, statusLine } from "@/lib/decider";
import { competitionGate, optionsGate, optionSpread, principlesGate, stepGate, strengthsGate } from "@/lib/gates";
import { assembleHypothesis, SENTENCE_MAX_WORDS, shortenSlot, SLOT_MAX_WORDS } from "@/lib/hypothesis";
import { overallStatus, pageStatus, alsoConsidered } from "@/lib/report";
import { migrateSteps, newSprint } from "@/lib/sprint";
import { STEPS_VERSION, stepByKey } from "@/lib/steps";
import { builtInStory, checkWhy, storyFor } from "@/lib/story";
import { labelFits, strengthLabels, suggestPlacement, suggestStrengths, uncitedPlacements } from "@/lib/strengths";
import type { BoardKey, NoteTag, Sprint } from "@/lib/types";

function addNote(s: Sprint, board: BoardKey, id: string, text: string, opts: { pick?: boolean; tag?: NoteTag; votes?: number } = {}) {
  s.boards[board].notes.push({ id, text, source: "me", votes: opts.votes ?? 0, tag: opts.tag });
  if (opts.pick) s.boards[board].picked.push(id);
}

/** A fictional sprint: a recipe app for busy parents. */
function sprint(): Sprint {
  const s = newSprint("Pantry");
  s.setup.project = "Pantry";
  s.setup.decider = "Ada";
  addNote(s, "customer", "c1", "Parents cooking on weeknights", { pick: true });
  addNote(s, "problem", "p1", "Deciding what to cook takes longer than cooking it", { pick: true });
  addNote(s, "competition", "k1", "Recipe sites", { pick: true, tag: "direct" });
  addNote(s, "competition", "k2", "Takeout apps", { pick: true, tag: "direct" });
  addNote(s, "competition", "k3", "The same five meals on rotation", { pick: true, tag: "substitute" });
  addNote(s, "competition", "k4", "Skip dinner planning and wing it", { tag: "nothing" });
  s.boards.competition.gorillaId = "k1";
  s.scales.push({ id: "q", left: "Slow", right: "Quick to decide", custom: true, scores: { us: 90 } });
  s.scales.push({ id: "f", left: "Generic", right: "Fits what's in the fridge", custom: true, scores: { us: 85 } });
  s.axes = ["q", "f"];
  addNote(s, "options", "o1", "Pantry app: a daily pick from what's in the fridge", { pick: true, tag: "known" });
  addNote(s, "options", "o2", "Text-message service: one dinner idea a day by SMS", { pick: true, tag: "form" });
  addNote(s, "options", "o3", "Grocers as the customer: meal ideas on shelf tags", { pick: true, tag: "customer" });
  addNote(s, "options", "o4", "Plan B: license the recipe matching to meal-kit firms", { pick: true, tag: "plan-b" });
  return s;
}

describe("P0.1 coach prompt", () => {
  const route = readFileSync(new URL("../app/api/coach/route.ts", import.meta.url), "utf8");
  it("talks about a project or company, not a new product", () => {
    expect(route).toContain("for a project or company");
    expect(route).not.toContain("for a new product");
  });
  it("says approach options are company-level paths unless the setup says otherwise", () => {
    expect(route).toMatch(/Approach options are different paths for the whole project/);
    expect(route).toMatch(/company and customer are settled/);
    expect(route).toMatch(/new-competitor/);
  });
});

describe("P0.2 option pushback", () => {
  it("no longer calls a format 'not an approach'", () => {
    expect(JSON.stringify(RULES.options)).not.toContain("format, not an approach");
  });
  it("nudges a bare one-word format", () => {
    const pb = localPushback("options", [{ id: "a", text: "An app" }]);
    expect(pb[0].suggestion).toBe("Say what it is and how it reaches the customer.");
  });
  it("lets a described format through", () => {
    expect(localPushback("options", [{ id: "a", text: "A web map, no install, shared by link" }])).toEqual([]);
  });
  it("flags options that read like a feature of today's product", () => {
    for (const t of ["Add a home screen widget", "Push notifications for new spots", "A weekly digest inside the app", "Filter by price"]) {
      expect(looksLikeFeature(t), t).toBe(true);
      expect(localPushback("options", [{ id: "a", text: t }])[0]?.issue).toMatch(/feature of today's product/);
    }
    expect(looksLikeFeature("Venues as the customer: show who posts about them")).toBe(false);
  });
});

describe("P0.3 option types and spread", () => {
  it("passes with a form, another customer and a plan B among 3 to 7 kept", () => {
    expect(optionsGate(sprint()).blocks).toEqual([]);
  });
  it("holds the step without each required kind", () => {
    const s = sprint();
    s.boards.options.notes = s.boards.options.notes.filter((n) => n.tag !== "plan-b");
    s.boards.options.picked = s.boards.options.picked.filter((id) => id !== "o4");
    expect(optionsGate(s).blocks.join(" ")).toMatch(/if plan a fails/);
    expect(optionSpread(s).missing).toEqual(["plan-b"]);
  });
  it("holds the step outside 3 to 7 kept", () => {
    const s = sprint();
    s.boards.options.picked = ["o2", "o3"];
    expect(optionsGate(s).blocks[0]).toMatch(/3 to 7/);
  });
  it("warns when more than half read like features", () => {
    const s = sprint();
    for (const [i, t] of ["A widget", "Push alerts", "A filter tab", "Leftovers card"].entries()) addNote(s, "options", `f${i}`, t, { pick: true, tag: "feature" });
    s.boards.options.picked = s.boards.options.picked.filter((id) => id !== "o1");
    expect(optionsGate(s).warns[0]).toMatch(/^4 of 7 read like features/);
  });
  it("built-in rivals give one option of each kind", () => {
    const r = builtInRivals("options", [], "Customer: parents\nProblem: deciding what to cook");
    expect(r.map((x) => x.tag)).toEqual(["form", "customer", "plan-b", "new-competitor", "known"]);
    for (const x of r) expect(looksLikeFeature(x.text), x.text).toBe(false);
  });
  it("is the gate for the options step only", () => {
    expect(stepGate(sprint(), stepByKey("options")!.n).blocks).toEqual([]);
    expect(stepGate(newSprint("x"), stepByKey("customer")!.n)).toEqual({ blocks: [], warns: [] });
  });
});

describe("P0.4 Decider review", () => {
  it("lists every decision point, with proposals and votes", () => {
    const s = sprint();
    s.reviewQuestions = { competitors: ["Is the one to beat recipe sites or takeout apps?"] };
    const pts = decisionPoints(s);
    expect(pts.map((p) => p.key)).toEqual(["customer", "problem", "advantages", "competitors", "differentiators", "principles", "options", "criteria", "bet"]);
    expect(pts.find((p) => p.key === "options")!.proposals).toHaveLength(4);
    expect(pts.find((p) => p.key === "competitors")!.questions).toHaveLength(1);
    expect(pts.find((p) => p.key === "bet")!.later).toMatch(/after the lenses/);
    expect(pts.every((p) => !p.decided)).toBe(true);
  });
  it("checks the limits before applying", () => {
    const s = sprint();
    expect(checkPicks(s, { options: { ids: ["o1", "o2"] } })[0].text).toMatch(/3 to 7/);
    expect(checkPicks(s, { competitors: { ids: ["k1", "k2", "k3"] } })[0].text).toMatch(/one to beat/);
    expect(checkPicks(s, { options: { ids: ["o1", "o2"], own: ["Cooking classes for parents"] } })).toEqual([]);
  });
  it("applies picks as locked, set by the Decider, including their own words", () => {
    const s = sprint();
    const done = applyDeciderPicks(s, {
      customer: { ids: [], own: ["Parents of toddlers"] },
      options: { ids: ["o2", "o3"], own: ["Cooking classes for parents"] },
      competitors: { ids: ["k1", "k2"], own: ["Cereal for dinner"], gorilla: "own:0" },
      criteria: { ids: [], own: ["Works on day one", "Pays within 90 days"] },
    }, "2026-12-15T10:00:00Z");
    expect(done).toEqual(["customer", "options", "competitors", "criteria"]);
    expect(s.setup.locked?.customer).toBe("Parents of toddlers");
    expect(s.boards.options.picked).toHaveLength(3);
    const g = s.boards.competition.notes.find((n) => n.id === s.boards.competition.gorillaId);
    expect(g?.text).toBe("Cereal for dinner");
    expect(s.pickedCriteria).toEqual(["Works on day one", "Pays within 90 days"]);
    expect(isDecided(s, "options")).toBe(true);
    expect(s.decided?.options).toEqual({ by: "Ada", at: "2026-12-15T10:00:00Z" });
  });
  it("says Decided by only for real picks, and never names a stand-in", () => {
    const s = sprint();
    s.setup.standIn = "picks made by Claude as a stand-in";
    expect(statusLine(s, ["options"]).text).toBe("Proposed, waiting for Ada");
    expect(pageStatus(s, "approaches")?.text).toBe("Proposed, waiting for Ada");
    expect(overallStatus(s)).toBe("Proposed, waiting for Ada");
    applyDeciderPicks(s, { options: { ids: ["o1", "o2", "o3"] } });
    expect(pageStatus(s, "approaches")?.text).toBe("Decided by Ada");
    expect(overallStatus(s)).toMatch(/^1 of 9 calls decided by Ada/);
    expect(overallStatus(s)).not.toMatch(/Claude/);
  });
  it("round-trips a picks file", () => {
    const s = sprint();
    const f = JSON.parse(JSON.stringify(picksFile(s, { options: { ids: ["o1", "o2", "o3"] } })));
    expect(isPicksFile(f)).toBe(true);
    expect(f.sprintId).toBe(s.id);
    expect(isPicksFile({ kind: "something" })).toBe(false);
  });
  it("never prints the stand-in line in the report or one-pager", () => {
    for (const f of ["../components/ReportView.tsx", "../components/PrintView.tsx", "../components/ReviewView.tsx"]) {
      const src = readFileSync(new URL(f, import.meta.url), "utf8");
      expect(src, f).not.toMatch(/standIn/);
      expect(src, f).not.toMatch(/picks made by Claude/i);
    }
  });
});

describe("P0.5 Strengths", () => {
  it("is step 15, between the one-pagers and the lenses", () => {
    expect(stepByKey("summaries")!.n).toBe(14);
    expect(stepByKey("strengths")!.n).toBe(15);
    expect(stepByKey("lenses")!.n).toBe(16);
  });
  it("keeps 1 to 4 labels: kept ones first, else the top-voted", () => {
    const s = sprint();
    s.strengths = { o2: ["Easy to try", "No install", "Cheap", "Works on any phone", "Fast"].map((t, i) => ({ id: `s${i}`, text: t, votes: 5 - i })) };
    expect(strengthLabels(s, "o2")).toEqual(["Easy to try", "No install", "Cheap", "Works on any phone"]);
    s.strengths.o2[4].picked = true;
    expect(strengthLabels(s, "o2")).toEqual(["Fast"]);
  });
  it("holds the step until every approach has a strength", () => {
    const s = sprint();
    expect(strengthsGate(s).blocks).toHaveLength(4);
    for (const o of s.boards.options.notes) (s.strengths ??= {})[o.id] = suggestStrengths(o);
    expect(strengthsGate(s).blocks).toEqual([]);
  });
  it("places a dot only with a cited label, and flags uncited placements", () => {
    const s = sprint();
    s.strengths = { o2: [{ id: "a", text: "No install, easy to try", votes: 2 }] };
    const lens = s.lenses.find((l) => l.id === "growth")!;
    const p = suggestPlacement(s, lens, "o2");
    expect(p.x > 50 || p.y > 50).toBe(true);
    expect(p.cite).toMatch(/^Strength: No install/);
    const none = suggestPlacement(s, lens, "o3");
    expect(none).toEqual({ x: 50, y: 50, cite: undefined });
    lens.positions = { o3: { x: 80, y: 80 } };
    expect(uncitedPlacements(s, lens).map((o) => o.id)).toEqual(["o3"]);
    lens.cites = { o3: "Research: grocers asked for this in 4 of 5 calls" };
    expect(uncitedPlacements(s, lens)).toEqual([]);
  });
  it("matches labels to axis ends", () => {
    expect(labelFits("Already built", "Fast to build")).toBe(true);
    expect(labelFits("Money sooner", "Fast to build")).toBe(false);
  });
  it("moves old saves so their steps keep their place", () => {
    const old = { ...newSprint("x"), stepsVersion: undefined, current: 17, status: { ...newSprint("x").status, 15: "done", 17: "active", 19: "done" } } as Sprint;
    const m = migrateSteps(old);
    expect(m.stepsVersion).toBe(STEPS_VERSION);
    expect(m.current).toBe(18);
    expect(m.status[16]).toBe("done");
    expect(m.status[18]).toBe("active");
    expect(m.status[20]).toBeUndefined(); // the old test step is gone: the sprint ends at 19
    expect(m.status[15]).toBe("todo");
    expect(migrateSteps(m)).toBe(m);
  });
});

describe("P0.6 approach one-pagers", () => {
  it("wants one sentence that names the problem and a differentiator", () => {
    const s = sprint();
    expect(checkWhy(s, "Parents get a dinner idea by text.").issues).toEqual([
      "Name the problem it solves.",
      "Tie it to a differentiator: “Quick to decide” or “Fits what's in the fridge”.",
    ]);
    expect(checkWhy(s, "Deciding what to cook gets quick: one idea a day, by text, that fits the fridge.").ok).toBe(true);
    expect(checkWhy(s, "Cooking decisions made quick. It fits the fridge.").issues).toContain("Keep it to one sentence.");
  });
  it("drafts a three-panel storyboard from the sprint's words, replaceable panel by panel", () => {
    const s = sprint();
    const st = builtInStory(s, "o2");
    expect(st).toHaveLength(3);
    expect(st[0]).toMatch(/deciding what to cook/i);
    expect(st[1]).toMatch(/one dinner idea a day by SMS/);
    s.summaries.o2 = { why: "", how: "", story: ["", "A text at 5pm with one recipe", ""] };
    expect(storyFor(s, "o2")).toEqual([st[0], "A text at 5pm with one recipe", st[2]]);
  });
});

describe("P0.7 hypothesis length", () => {
  it("shortens long slots at a natural break", () => {
    expect(shortenSlot("A daily text with one dinner idea that fits what is already in your fridge")).toBe("A daily text with one dinner idea");
    expect(shortenSlot("Recipe sites, takeout apps, meal kits and grocery apps")).toBe("Recipe sites, takeout apps and others");
    expect(shortenSlot("Quick")).toBe("Quick");
  });
  it("keeps the long version as detail and warns when a slot stays long", () => {
    const s = sprint();
    s.topBet = "o2";
    s.hypothesis.overrides.problem = "deciding what to cook every single weeknight after a long day at work with tired kids";
    const h = assembleHypothesis(s);
    expect(h.slots.approach).toBe("text-message service");
    expect(h.long).toContain("Text-message service: one dinner idea a day by SMS".toLowerCase().slice(0, 10));
    expect(h.warnings.map((w) => w.slot)).toContain("problem");
    expect(h.warnings.map((w) => w.slot)).not.toContain("approach");
    expect(SLOT_MAX_WORDS).toBe(8);
    expect(SENTENCE_MAX_WORDS).toBe(45);
  });
});

describe("P1", () => {
  it("competition needs a do-nothing and a workaround on the board, and a gorilla", () => {
    const s = sprint();
    expect(competitionGate(s).blocks).toEqual([]);
    s.boards.competition.notes = s.boards.competition.notes.filter((n) => n.tag !== "nothing");
    expect(competitionGate(s).blocks[0]).toMatch(/do nothing/);
    s.boards.competition.gorillaId = undefined;
    expect(competitionGate(s).blocks.join(" ")).toMatch(/open first/);
  });
  it("shows unpicked do-nothing and workarounds on the Basics page", () => {
    expect(alsoConsidered(sprint()).map((n) => n.text)).toEqual(["Skip dinner planning and wing it"]);
  });
  it("principles default to 3; a 4th needs the Decider's OK", () => {
    const s = sprint();
    for (const [i, t] of ["When in doubt, quicker", "Use what's in the fridge", "Never shame a takeout night", "Metric first"].entries())
      addNote(s, "principles", `r${i}`, t, { pick: true, tag: i === 2 ? "safeguard" : "differentiate" });
    expect(principlesGate(s).blocks[0]).toMatch(/3 principles at most/);
    s.allowFourthPrinciple = true;
    expect(principlesGate(s).blocks).toEqual([]);
  });
  it("custom lenses explain 2 to 4 charts, the book's checklist count", () => {
    expect(stepByKey("customLenses")!.explain).toMatch(/two to four charts/);
  });
});

describe("drafted answers", () => {
  it("shows Drafted, <Decider> to confirm until the Decider picks", async () => {
    const { decisionState, stepStatus } = await import("@/lib/decider");
    const s = sprint();
    s.drafted = { options: { by: "facilitator", at: "2026-12-15" }, bet: { by: "facilitator", at: "2026-12-15" } };
    expect(pageStatus(s, "approaches")?.text).toBe("Drafted, Ada to confirm");
    expect(stepStatus(s, "options")?.text).toBe("Drafted, Ada to confirm");
    expect(stepStatus(s, "advantages")).toBeUndefined();
    expect(decisionState(s, ["options", "advantages"])).toBe("proposed");
    applyDeciderPicks(s, { options: { ids: ["o1", "o2", "o3"] } });
    expect(pageStatus(s, "approaches")?.text).toBe("Decided by Ada");
    expect(s.drafted.options).toBeUndefined();
  });
  it("says Drafted on page 1 when every open call is drafted", () => {
    const s = sprint();
    s.drafted = Object.fromEntries(["customer", "problem", "advantages", "competitors", "differentiators", "principles", "options", "criteria", "bet"].map((k) => [k, { by: "x", at: "y" }]));
    expect(overallStatus(s)).toBe("9 of 9 calls drafted, Ada to confirm");
  });
  it("keeps the Decider's words in the sentence and offers a drafted rewording separately", () => {
    const s = sprint();
    s.setup.locked = { customer: "Parents cooking dinner on weeknights after work in small apartments" };
    s.hypothesis.overrides.customer = "busy parents";
    const h = assembleHypothesis(s);
    expect(h.rejected).toEqual(["customer"]);
    expect(h.sentence).toContain("parents cooking dinner on weeknights");
    expect(h.proposed).toContain("If we help busy parents solve");
  });
});

describe("the Decider at the screen", () => {
  it("counts a solo Decider's own live picks as decided, with no stand-in", async () => {
    const { madeByDecider, stepStatus } = await import("@/lib/decider");
    const s = sprint();
    s.drafted = undefined;
    s.decided = undefined;
    s.setup.locked = undefined;
    s.boards.customer.notes.push({ id: "cu1", text: "Parents cooking on weeknights", source: "me", votes: 0 });
    s.boards.customer.picked = ["cu1"];
    expect(madeByDecider(s, "customer")).toBe(true);
    expect(madeByDecider(s, "problem")).toBe(s.boards.problem.picked.length > 0);
    expect(stepStatus(s, "customer")?.text).toBe("Decided by Ada");
    expect(pageStatus(s, "basics")?.text).not.toMatch(/Drafted/);
  });
  it("never treats drafted answers as the Decider's own", async () => {
    const { madeByDecider } = await import("@/lib/decider");
    const s = sprint();
    s.boards.customer.notes.push({ id: "cu1", text: "Parents cooking on weeknights", source: "me", votes: 0 });
    s.boards.customer.picked = ["cu1"];
    s.setup.locked = undefined;
    s.drafted = { customer: { by: "facilitator", at: "2026-12-15" } };
    expect(madeByDecider(s, "customer")).toBe(false);
  });
});

describe("first sentence", () => {
  it("doesn't stop at an abbreviation or inside brackets", async () => {
    const { firstSentence } = await import("@/lib/locked");
    expect(firstSentence("TikTok search (incl. Must Eat in SF) plus Google Maps. Then more.")).toBe("TikTok search (incl. Must Eat in SF) plus Google Maps.");
    expect(firstSentence("One. Two.")).toBe("One.");
    expect(firstSentence("No dot at all")).toBe("No dot at all");
  });
});

describe("bullets", () => {
  it("keep an abbreviation inside its sentence", async () => {
    const { toBullets } = await import("@/lib/text");
    expect(toBullets("TikTok search (incl. Must Eat in SF) plus Google Maps, the way they do it today.")).toEqual(["TikTok search (incl. Must Eat in SF) plus Google Maps, the way they do it today."]);
    expect(toBullets("One thing. Two things. 3. Three")).toEqual(["One thing.", "Two things.", "Three"]);
  });
});
