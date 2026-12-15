import { describe, expect, it } from "vitest";
import {
  addWorkdays, approachName, approachRest, dayLabel, decidedLine, lensCharts, nextSteps, numberedSteps,
  lensWhat, PAGE_INTROS, pageOneProblems, parseSchedule, plainReasons, plainVerdict, winBars, withArticle,
} from "@/lib/report";
import { labelClashes, layoutLabels, wrapText, type LabelItem } from "@/lib/labels";
import { newSprint, uid } from "@/lib/sprint";
import { builtInTestPlan } from "@/lib/testplan";
import { sprintTerms } from "@/lib/summary";

/** A finished sprint shaped like a real one: Tuesday Dec 15 2026, solo, Decider Nick. */
function finished() {
  const s = newSprint("Closish");
  s.updatedAt = "2026-12-15T11:00:00.000Z";
  s.setup.decider = "Nick";
  s.setup.locked = { customer: "People looking for a place to eat or drink through TikTok and Instagram", problem: "They switch between five apps to pick a place." };
  const [a, b, c] = [uid("n"), uid("n"), uid("n")];
  s.boards.options.notes.push(
    { id: a, text: "The Closish map: every nearby place people are posting about, with its videos, distance, open-now and rating in one look", source: "me", votes: 3 },
    { id: b, text: "Tonight's pick: the app opens on one nearby, open-now place, also as a 5pm push", source: "me", votes: 2 },
    { id: c, text: "Weekly digest: every Friday, the five places the most people posted", source: "rival", votes: 1 },
  );
  s.boards.options.picked = [a, b, c];
  s.topBet = a;
  s.backup = b;
  s.lenses[0].positions = { [a]: { x: 80, y: 80 }, [b]: { x: 70, y: 70 }, [c]: { x: 30, y: 60 } };
  s.lenses[1].positions = { [a]: { x: 90, y: 90 }, [b]: { x: 40, y: 70 }, [c]: { x: 60, y: 60 } };
  s.testPlan = {
    source: "claude",
    assumption: "People will pick a place faster on Closish than with Google Maps.",
    experiment: "Use the live app on a test phone. No new build needed.",
    versus: "Google Maps plus their own TikTok search. Same task, alternating order.",
    recruit: "About five people who picked a place from TikTok in the last month. Offer a $20 gift card.",
    script: "1. Ask about the last time. 2. Task A on Google Maps. Time it. 3. Task B on Closish.",
    signal: "Pass: at least 4 of 5 finish faster on Closish. Mixed: 3 of 5. Fail: fewer than 3 of 5.",
    schedule: "Day 1 recruit and check that data is fresh. Days 2 to 4 run five 20-minute sessions. Day 5 score the results and decide.",
    next: "Pass: run a two-week return test with Tonight's pick. Mixed: change the card and rerun. Fail: test the backup next and keep the map.",
  };
  return { s, a, b, c };
}

describe("page 1: summary and next steps", () => {
  it("gives the verdict in four plain lines", () => {
    const lines = plainVerdict(finished().s);
    expect(lines.map((l) => l.key)).toEqual(["build", "why", "risk", "fallback"]);
    expect(lines.every((l) => l.text.length > 0)).toBe(true);
  });

  it("keeps the backup's name as written", () => {
    const fb = plainVerdict(finished().s).find((l) => l.key === "fallback")!;
    expect(fb.text).toMatch(/^We switch to Tonight's pick: /);
  });

  it("dates every step in workdays after the sprint and names an owner", () => {
    const steps = nextSteps(finished().s);
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(steps.length).toBeLessThanOrEqual(5);
    expect(steps.map((x) => x.date)).toEqual(["Wed Dec 16", "Thu Dec 17 – Mon Dec 21", "Tue Dec 22", "From Wed Dec 23"]);
    expect(steps.every((x) => x.owner === "Nick")).toBe(true);
    expect(steps[2].detail).toMatch(/^It passes if at least 4 of 5/);
    expect(steps[3].what).toMatch(/^If it passes: run a two-week return test/);
  });

  it("splits owners by role: prep and follow-up shared, sessions to the test lead, the call to the Decider", () => {
    const { s } = finished();
    s.setup.testLead = "Ana";
    expect(nextSteps(s).map((x) => x.owner)).toEqual(["Nick + Ana", "Ana", "Nick", "Nick + Ana"]);
  });

  it("uses the facilitator as test lead in team mode", () => {
    const { s } = finished();
    s.participants = [{ id: "p1", name: "Nick", role: "decider" }, { id: "p2", name: "Ana", role: "facilitator" }];
    expect(nextSteps(s)[1].owner).toBe("Ana");
  });

  it("explains a figure from the setup sentence it came from", () => {
    const { s } = finished();
    s.setup.context = "Live in three cities. People who open the app engage (71% open a place) but few come back the next week yet.";
    s.testPlan!.next = "Pass: run a return test with Tonight's pick, since the 71% open rate with weak return visits is the next gap. Fail: stop.";
    const last = nextSteps(s)[3];
    expect(last.what).toBe("If it passes: run a return test with Tonight's pick.");
    expect(last.detail).toBe("Why, from the app today: people who open the app engage (71% open a place) but few come back the next week. If it fails: stop.");
  });

  it("drops a figure it can't trace instead of showing it bare", () => {
    const { s } = finished();
    s.setup.context = "";
    s.testPlan!.next = "Pass: run a return test, since the 71% open rate is the next gap.";
    const last = nextSteps(s)[3];
    expect(last.what).toBe("If it passes: run a return test.");
    expect(`${last.what} ${last.detail ?? ""}`).not.toMatch(/71%/);
  });

  it("uses no method words, also with the built-in test plan", () => {
    const { s } = finished();
    expect(pageOneProblems(s)).toEqual([]);
    s.testPlan = builtInTestPlan(s);
    s.verdict = undefined;
    expect(pageOneProblems(s)).toEqual([]);
    for (const st of nextSteps(s)) expect(sprintTerms(`${st.what} ${st.detail ?? ""}`)).toEqual([]);
  });

  it("falls back to a fixed schedule when the plan has no day numbers", () => {
    const { s } = finished();
    s.testPlan!.schedule = "Next week, whenever people are free.";
    const steps = nextSteps(s);
    expect(steps[0].date).toBe("Wed Dec 16 – Thu Dec 17");
    expect(steps.length).toBe(5);
  });

  it("has no steps without a test plan", () => {
    const { s } = finished();
    s.testPlan = undefined;
    expect(nextSteps(s)).toEqual([]);
  });
});

describe("schedule and dates", () => {
  it("reads both 'Day 1 x' and 'Days 1–2: x'", () => {
    expect(parseSchedule("Days 1–2: build the prototype. Day 3: recruit. Day 4: sessions. Day 5: decide.")).toEqual([
      { from: 1, to: 2, text: "Build the prototype" },
      { from: 3, to: undefined, text: "Recruit" },
      { from: 4, to: undefined, text: "Sessions" },
      { from: 5, to: undefined, text: "Decide" },
    ]);
    expect(parseSchedule("Day 1 recruit. Days 2 to 4 run sessions.")[1]).toEqual({ from: 2, to: 4, text: "Run sessions" });
  });

  it("skips weekends", () => {
    const fri = new Date("2026-12-18T10:00:00Z");
    expect(dayLabel(addWorkdays(fri, 1))).toBe("Mon Dec 21");
    expect(dayLabel(addWorkdays(fri, 5))).toBe("Fri Dec 25");
  });
});

describe("exercise pages", () => {
  it("has an intro line for every page, in our own short words", () => {
    for (const p of Object.values(PAGE_INTROS)) {
      expect(p.what.split(" ").length).toBeLessThanOrEqual(22);
    }
  });

  it("has a decided line for every page", () => {
    const { s } = finished();
    for (const k of Object.keys(PAGE_INTROS) as Array<keyof typeof PAGE_INTROS>) expect(decidedLine(s, k)).toBeTruthy();
  });

  it("counts wins per approach across every lens, most first", () => {
    const { s, a, b, c } = finished();
    const bars = winBars(s);
    expect(bars.map((x) => x.id)).toEqual([a, b, c]);
    expect(bars[0]).toMatchObject({ name: "The Closish map", wins: 2, of: 4, bet: true });
    expect(bars[1]).toMatchObject({ wins: 1, backup: true });
  });

  it("adds the day 1 chart as the last lens when there is one", () => {
    const { s, a } = finished();
    expect(lensCharts(s).length).toBe(4);
    s.axes = ["fast", "easy"];
    s.diffLensPositions = { [a]: { x: 90, y: 90 } };
    const ls = lensCharts(s);
    expect(ls.length).toBe(5);
    expect(ls[4]).toMatchObject({ day1: true, name: "Day 1 chart", x: { low: "Slow", high: "Fast" } });
    expect(winBars(s)[0]).toMatchObject({ wins: 3, of: 5 });
  });
});

describe("plain wording", () => {
  it("picks a or an", () => {
    expect(withArticle("engineer who wants to ship")).toBe("an engineer who wants to ship");
    expect(withArticle("customer advocate")).toBe("a customer advocate");
    expect(withArticle("user")).toBe("a user");
    expect(lensWhat(lensCharts(finished().s)[1])).toMatch(/^Through the eyes of an engineer/);
  });

  it("takes bracketed asides out of the Decider's reasons", () => {
    expect(plainReasons("GeoTok is the closest rival (it also needs more than one post), so we win on counts.")).toEqual([
      "GeoTok is the closest rival, so we win on counts.",
    ]);
  });
});

describe("names and steps", () => {
  it("takes the name before the colon and never clips it", () => {
    expect(approachName("The Closish map: every nearby place")).toBe("The Closish map");
    const long = "One very long approach name with many words that has no colon at all";
    expect(approachName(long)).toBe(long);
    expect(approachRest("If the app does not grow: sell restaurants a weekly report")).toBe("Sell restaurants a weekly report.");
  });

  it("splits a script on step numbers only", () => {
    expect(numberedSteps("1. Ask. 2. Task A on Google Maps. Time it. 3. Task B.")).toEqual(["Ask.", "Task A on Google Maps. Time it.", "Task B."]);
    expect(numberedSteps("Just talk to them.")).toEqual(["Just talk to them."]);
  });
});

describe("chart labels", () => {
  it("wraps on spaces without cutting words", () => {
    const lines = wrapText("Searching TikTok and Instagram (including TikTok's new Must Eat guide), then saving posts", 28);
    expect(lines.every((l) => l.length <= 28)).toBe(true);
    expect(lines.join(" ")).toBe("Searching TikTok and Instagram (including TikTok's new Must Eat guide), then saving posts");
  });

  it("places crowded labels with no overlaps", () => {
    // Seven approaches bunched in one corner, like a real lens chart.
    const pts = [[85, 80], [70, 85], [60, 65], [55, 60], [55, 75], [75, 70], [45, 80]];
    const items: LabelItem[] = pts.map(([x, y], i) => ({
      id: `o${i}`, cx: 80 + x * 9, cy: 14 + (100 - y) * 5.2, r: 10, fontSize: 16, lines: [["The Closish map", "Tonight's pick", "Share to Closish", "Group pick", "Swipe feed", "Ask box", "Weekly digest"][i]],
    }));
    const placed = layoutLabels(items, { x: 80, y: 14, w: 900, h: 520 });
    expect(labelClashes(items, placed)).toBe(0);
    for (const p of placed) {
      expect(p.box.x).toBeGreaterThanOrEqual(80);
      expect(p.box.x + p.box.w).toBeLessThanOrEqual(980);
    }
  });
});
