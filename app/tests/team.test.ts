import { describe, expect, it } from "vitest";
import { newSprint } from "@/lib/sprint";
import {
  assignRole, canDecide, canDrive, castVote, median, myScore, scaleVoteCounts, setScore, toggleScaleVote, visibleNotes, votesUsed, writtenCounts,
} from "@/lib/team";
import type { Sprint } from "@/lib/types";

function teamSprint(): Sprint {
  const s = newSprint("Team test");
  s.setup.mode = "team";
  s.participants = [
    { id: "ana", name: "Ana", role: "decider" },
    { id: "bo", name: "Bo", role: "facilitator" },
    { id: "cy", name: "Cy", role: "member" },
  ];
  s.boards.customer.notes = [
    { id: "n1", text: "Ana's note", source: "me", votes: 0, authorId: "ana" },
    { id: "n2", text: "Bo's note", source: "me", votes: 0, authorId: "bo" },
    { id: "n3", text: "Cy's note", source: "me", votes: 0, authorId: "cy" },
    { id: "r1", text: "A rival idea", source: "rival", rival: "The Skeptic", votes: 0 },
  ];
  return s;
}

describe("team roles", () => {
  it("only the Decider decides; the Facilitator and Decider drive", () => {
    const s = teamSprint();
    expect(canDecide(s, "ana")).toBe(true);
    expect(canDecide(s, "bo")).toBe(false);
    expect(canDrive(s, "bo")).toBe(true);
    expect(canDrive(s, "ana")).toBe(true);
    expect(canDrive(s, "cy")).toBe(false);
    expect(canDecide(s, null)).toBe(false);
  });

  it("solo mode lets the one user do everything", () => {
    const s = newSprint("Solo");
    expect(canDecide(s, "me")).toBe(true);
    expect(canDrive(s, "me")).toBe(true);
  });

  it("keeps a single Decider when roles change, and syncs names for the one-pager", () => {
    const s = teamSprint();
    assignRole(s, "cy", "decider");
    expect(s.participants.filter((p) => p.role === "decider").map((p) => p.id)).toEqual(["cy"]);
    expect(s.participants.find((p) => p.id === "ana")!.role).toBe("member");
    expect(s.setup.decider).toBe("Cy");
    expect(s.setup.team).toBe("Ana, Bo, Cy");
  });
});

describe("note-and-vote in team mode", () => {
  it("hides everyone else's notes, rivals included, until the reveal", () => {
    const s = teamSprint();
    expect(visibleNotes(s, "customer", "cy").map((n) => n.id)).toEqual(["n3"]);
    expect(writtenCounts(s, "customer")).toEqual({ ana: 1, bo: 1, cy: 1 });
    s.boards.customer.phase = "vote";
    const seen = visibleNotes(s, "customer", "cy").map((n) => n.id);
    expect(seen.sort()).toEqual(["n1", "n2", "n3", "r1"]);
  });

  it("shows notes in the same shuffled order to everyone", () => {
    const s = teamSprint();
    s.boards.customer.phase = "vote";
    expect(visibleNotes(s, "customer", "ana").map((n) => n.id)).toEqual(visibleNotes(s, "customer", "cy").map((n) => n.id));
  });

  it("gives each person their own dot budget and only allows voting in the vote phase", () => {
    const s = teamSprint();
    const b = s.boards.customer;
    expect(castVote(s, b, "n1", "cy", 1, 2)).toBe(false); // still writing
    b.phase = "vote";
    expect(castVote(s, b, "n1", "cy", 1, 2)).toBe(true);
    expect(castVote(s, b, "n1", "cy", 1, 2)).toBe(true);
    expect(castVote(s, b, "n2", "cy", 1, 2)).toBe(false); // Cy is out of dots
    expect(castVote(s, b, "n2", "ana", 1, 2)).toBe(true); // Ana still has hers
    expect(b.notes.find((n) => n.id === "n1")!.votes).toBe(2);
    expect(votesUsed(s, b, "cy")).toBe(2);
    expect(castVote(s, b, "n2", "cy", -1, 2)).toBe(false); // can't remove someone else's dot
    expect(castVote(s, b, "n1", "cy", -1, 2)).toBe(true);
    expect(b.notes.find((n) => n.id === "n1")!.votes).toBe(1);
  });
});

describe("scores and scale votes", () => {
  it("takes the median", () => {
    expect(median([])).toBe(50);
    expect(median([10, 90, 70])).toBe(70);
    expect(median([10, 20, 30, 40])).toBe(25);
  });

  it("keeps each person's slider and charts the team median", () => {
    const s = teamSprint();
    const sc = s.scales[0];
    setScore(s, sc, "ana", "us", 90);
    setScore(s, sc, "bo", "us", 40);
    setScore(s, sc, "cy", "us", 80);
    expect(myScore(s, sc, "bo", "us")).toBe(40);
    expect(sc.scores.us).toBe(80);
  });

  it("counts each person's top-6 scale votes", () => {
    const s = teamSprint();
    const [a, b] = s.scales;
    toggleScaleVote(s, "ana", a.id);
    toggleScaleVote(s, "bo", a.id);
    toggleScaleVote(s, "bo", b.id);
    toggleScaleVote(s, "bo", b.id); // toggled off again
    expect(scaleVoteCounts(s)).toEqual({ [a.id]: 2 });
    expect(s.scaleVotes).toEqual([]);
  });
});
