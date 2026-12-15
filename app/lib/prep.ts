// Before the sprint: what has to be true before Day 1 starts, and the short note each person
// sends so colleagues know they are offline. Our own wording throughout.

import { isTeam } from "./team";
import type { Sprint } from "./types";

export interface ReadyItem {
  id: string;
  label: string;
  /** Why it matters, in one line. */
  why: string;
}

export const READY_ITEMS: ReadyItem[] = [
  { id: "decider", label: "The Decider is in, for both days", why: "Calls made without them don't stick, and a stand-in who knows their mind isn't enough." },
  { id: "team", label: "Five people at most, from different jobs", why: "Past five, it slows down; one person per function gives you real contrast." },
  { id: "facilitator", label: "Someone runs the clock", why: "A team member, an outsider, or this app. Someone has to move the group on." },
  { id: "time", label: "Two full days blocked, 10:00 to 16:00", why: "Whole days build focus; scattered hours lose half their time to switching." },
  { id: "offline", label: "Everyone has sent their offline note", why: "Cancelling meetings is easier when everyone knows why, before it happens." },
];

export const readyCount = (s: Sprint) => READY_ITEMS.filter((r) => s.setup.ready?.[r.id]).length;

/** The note each person sends before the sprint. Plain, short, and the same for everyone. */
export function offlineMessage(s: Sprint): string {
  const project = s.setup.project.trim() || "our most important project";
  const when = s.setup.dates?.trim();
  const urgent = s.setup.urgentContact?.trim();
  const who = isTeam(s) && s.participants.length > 1 ? "Our team is" : "I'm";
  return [
    `${who} spending ${when ? when : "the next two days"} fully focused on ${project}. It's the most important thing we're working on right now, so I'm cancelling my meetings and will be slow to reply until it's done.`,
    urgent ? `If something can't wait, please contact ${urgent}.` : "If something truly can't wait, call me.",
    "Thanks for understanding.",
  ].join(" ");
}
