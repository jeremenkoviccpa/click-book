// The facilitator's "team of rivals" and pushback. The API route asks Claude when a key
// is configured; everything here is the built-in fallback that works with no key.

import type { BoardKey, NoteTag, PlainSummary, Pushback, TestPlan } from "./types";

export interface CoachNote {
  id: string;
  text: string;
  tag?: NoteTag;
}

export interface CoachRequest {
  task: "rivals" | "scales" | "loops" | "testplan" | "plain" | "verdict";
  /** The board's answer was set by the Decider: no rivals, no pushback. */
  locked?: boolean;
  board?: BoardKey;
  notes: CoachNote[];
  digest: string;
  /** Existing scales for the "scales" task, e.g. "Slow ↔ Fast". */
  existing?: string[];
}

export interface RivalIdea {
  rival: string;
  text: string;
  why: string;
  tag?: NoteTag;
}

export interface ScaleIdea {
  left: string;
  right: string;
  why: string;
}

export interface CoachResponse {
  source: "claude" | "built-in";
  rivals: RivalIdea[];
  pushback: Pushback[];
  scales?: ScaleIdea[];
  plan?: string;
  /** "testplan" task, Claude only. The client builds the built-in plan itself. */
  testPlan?: Omit<TestPlan, "source">;
  /** "plain" task, Claude only. The client builds the built-in summary itself. */
  plain?: Omit<PlainSummary, "source">;
  /** "verdict" task, Claude only: why, weak, test and pass. Names come from the sprint. */
  verdict?: { why: string; weak: string; test: string; pass: string };
  error?: string;
}

// ---------- pushback (always runs locally, instantly) ----------

/** Words that describe a piece of an app's screen rather than a path for the company. */
export const FEATURE_RE =
  /\b(widget|push( notification)?s?|notifications?|feed|tab|button|card|filter|digest|toggle|badge|onboarding|home ?screen|search bar|dark mode|in[- ]app|inside the app|the app opens|swipe|ask box|leaderboard)\b/i;

/** True when an option reads like a feature inside the current product. */
export const looksLikeFeature = (text: string) => FEATURE_RE.test(text);

type Rule = { re: RegExp; issue: string; suggestion: string };

export const RULES: Partial<Record<BoardKey | "scale", Rule[]>> = {
  customer: [
    {
      re: /^(the\s+)?(users?|everyone|everybody|people|anyone|customers?|consumers?|businesses|companies|the public|the market)\.?$/i,
      issue: "That describes everybody, which means nobody in particular.",
      suggestion: "Name a group you could find ten of by Friday, e.g. who they are and the situation they're in.",
    },
    {
      re: /\b(\d{2}\s*[-–]\s*\d{2}|aged|age \d|income|demographic|millennials?|gen ?z|boomers?)\b/i,
      issue: "This leans on demographics. Age brackets don't tell you who has the problem.",
      suggestion: "Describe them by situation or behaviour instead (what they're trying to do, when it hurts).",
    },
  ],
  problem: [
    {
      re: /\b(no|lack of|there is no|doesn'?t have|need(s)? an?|missing)\b.*\b(app|platform|tool|software|website|solution|ai)\b/i,
      issue: "This is a missing product, not a problem. Customers don't wake up wanting an app.",
      suggestion: "Say what goes wrong in their day without it: the time, money or embarrassment it costs.",
    },
    {
      re: /^.{0,18}$/,
      issue: "Too short to test. A stranger couldn't tell whether they have this problem.",
      suggestion: "Add who feels it and when: '[customer] can't ___ when ___'.",
    },
  ],
  advantages: [
    {
      re: /\b(passion(ate)?|make the world (a )?better|great team|hard[- ]?work(ing)?|innovative|we care|best people)\b/i,
      issue: "Every team says this, so it can't be your edge.",
      suggestion: "Be specific: a skill you've proven, a fact you learned the hard way, the moment you got annoyed enough to start.",
    },
  ],
  competition: [
    {
      re: /\b(none|no one|nobody|no competitors?|nothing like (us|it))\b/i,
      issue: "'No competition' usually means the problem isn't real, or the workaround is invisible to you.",
      suggestion: "What do customers do today instead, even if it's a spreadsheet, a group chat or just giving up?",
    },
  ],
  principles: [
    {
      re: /\b(excellence|always innovate|innovation|customer[- ]first|be (great|awesome|the best)|quality|integrity|move fast)\b/i,
      issue: "That's a slogan. It won't help anyone choose between two options on a Tuesday.",
      suggestion: "Write it as advice for a specific trade-off: 'When X conflicts with Y, choose X because…'.",
    },
  ],
  options: [
    {
      re: /^(an?\s+|the\s+)?(mobile\s+|web\s+)?(app|website|site|platform|ai|mvp|saas|service|tool)\.?$/i,
      issue: "One word doesn't say enough to compare it with the other paths.",
      suggestion: "Say what it is and how it reaches the customer.",
    },
    {
      re: FEATURE_RE,
      issue: "This looks like a feature of today's product.",
      suggestion: "Is it a different path for the whole company? If not, fold it into one of the paths as a detail.",
    },
  ],
  scale: [
    {
      re: /\b(better|best|good|ux|quality|nicer|great|improved|superior)\b/i,
      issue: "'Better' isn't a differentiator, because every competitor claims it.",
      suggestion: "Name the specific thing customers would notice, like fast, effortless, private or fun.",
    },
  ],
};

export function localPushback(board: BoardKey | "scale", notes: CoachNote[]): Pushback[] {
  const rules = RULES[board] ?? [];
  const out: Pushback[] = [];
  for (const n of notes) {
    const t = n.text.trim();
    if (!t) continue;
    for (const r of rules) {
      if (r.re.test(t)) {
        out.push({ noteId: n.id, issue: r.issue, suggestion: r.suggestion });
        break;
      }
    }
  }
  return out;
}

// ---------- built-in rivals ----------

const field = (digest: string, key: string) =>
  digest.split("\n").find((l) => l.startsWith(`${key}:`))?.slice(key.length + 1).trim() ?? "";

const RIVALS = { skeptic: "The Skeptic", voice: "Customer's voice", contrarian: "The Contrarian" } as const;

export function builtInRivals(board: BoardKey, notes: CoachNote[], digest: string): RivalIdea[] {
  // Build on the user's most specific note, not on one the pushback rules flag as vague.
  const flagged = new Set(localPushback(board, notes).map((p) => p.noteId));
  const mine = [...notes].filter((n) => !flagged.has(n.id)).sort((a, b) => b.text.length - a.text.length)[0]?.text.trim();
  const customer = lowerFirst(field(digest, "Customer")) || "your customer";
  const problem = lowerFirst(field(digest, "Problem")) || "the problem";
  const project = field(digest, "Project") || "the product";
  const gorilla = field(digest, "Gorilla");
  switch (board) {
    case "customer":
      return [
        {
          rival: RIVALS.skeptic,
          text: mine ? `The most frustrated slice of "${mine}": the ones already hacking around this every week` : "People already paying, in time or money, to work around this every week",
          why: "A narrow group in pain adopts faster than a broad group that's mildly annoyed.",
        },
        {
          rival: RIVALS.contrarian,
          text: mine ? `Whoever pays or organises on behalf of "${mine}", if that's someone else` : "The person who organises or pays for everyone else",
          why: "The buyer and the user are often different people, and the buyer decides.",
        },
        {
          rival: RIVALS.voice,
          text: mine ? `"${mine}", but only the ones who go out at least once a week` : "The last three people who complained to you about this, described the way they'd describe themselves",
          why: "Real people beat personas, and you can call them next week.",
        },
      ];
    case "problem":
      return [
        {
          rival: RIVALS.voice,
          text: `${cap(customer)} waste time and money on a workaround that still leaves them unsure`,
          why: "Problems people already pay to dodge are the easiest to prove.",
        },
        {
          rival: RIVALS.skeptic,
          text: `${cap(customer)} only notice the problem at the worst moment, when it's too late to fix`,
          why: "A timing problem suggests a very specific product moment.",
        },
        {
          rival: RIVALS.contrarian,
          text: `${cap(customer)} have plenty of options but no way to trust any of them`,
          why: "Sometimes the problem is choosing, not finding.",
        },
      ];
    case "advantages":
      return [
        { rival: RIVALS.skeptic, tag: "capability", text: `Something you've already built or shipped for ${project} that took others months`, why: "Proven speed is an edge startups can actually keep." },
        { rival: RIVALS.voice, tag: "insight", text: `What ${customer} told you that contradicts what everyone assumes`, why: "Insights hide in the moments you were surprised." },
        { rival: RIVALS.contrarian, tag: "motivation", text: `The specific moment ${problem} annoyed you personally`, why: "A concrete origin story keeps a team going through the hard parts." },
      ];
    case "competition":
      return [
        { rival: RIVALS.skeptic, tag: "nothing", text: "Doing nothing and living with it", why: "The status quo is free and already installed." },
        { rival: RIVALS.voice, tag: "substitute", text: "A group chat plus a spreadsheet (the homemade workaround)", why: "Most people solve new problems with tools they already have." },
        {
          rival: RIVALS.contrarian,
          tag: "direct",
          text: gorilla ? `${gorilla} adding your feature next quarter` : "The biggest app your customer already opens daily",
          why: "The incumbent can copy features, so the edge has to be harder to copy than that.",
        },
      ];
    case "principles": {
      const d = field(digest, "Differentiators") || "your two differentiators";
      return [
        { rival: RIVALS.skeptic, tag: "differentiate", text: `When a feature makes us less ${d.split(",")[0]?.trim() || "focused"}, cut the feature`, why: "Turns the first axis into a decision rule." },
        { rival: RIVALS.voice, tag: "differentiate", text: `Test every change with a real ${customer.replace(/^the /i, "")} before it ships`, why: "Keeps the second axis honest." },
        { rival: RIVALS.contrarian, tag: "safeguard", text: "Never grow by making users feel worse (no dark patterns, no guilt, no addictive loops)", why: "Success that harms customers eventually kills the product." },
      ];
    }
    case "options":
      // One path of each kind, each a different way for the whole project to go.
      return [
        { rival: RIVALS.voice, tag: "form", text: `A different form: solve ${problem} without an app, through a website or a service people already use`, why: "The shape of the solution decides who can try it and how fast." },
        { rival: RIVALS.contrarian, tag: "customer", text: `A different customer first: the businesses that serve ${customer}, who pay to reach them`, why: "Sometimes the open question is who, not what." },
        { rival: RIVALS.skeptic, tag: "plan-b", text: "If plan A fails: run it by hand for 20 customers, or sell what you've built to someone who needs it", why: "A plan B keeps the project alive when the first bet stalls." },
        { rival: "A new rival", tag: "new-competitor", text: `How a brand-new startup would attack ${problem}: one narrow promise, no install, spread through a channel customers already use`, why: "Fresh competitors don't carry your assumptions." },
        { rival: "The obvious path", tag: "known", text: mine ? `Keep going with "${mine}", done properly` : `Keep going with ${project} as planned, done properly`, why: "The known path deserves a fair look next to the others." },
      ];
  }
}

export function builtInScales(digest: string): ScaleIdea[] {
  const gorilla = field(digest, "Gorilla") || "the gorilla";
  return [
    { left: "Generic", right: "Made for you", why: `Personal fit is hard for ${gorilla} to copy at scale.` },
    { left: "Lonely", right: "Social", why: "Products people use together spread on their own." },
    { left: "Overwhelming", right: "Decided in a minute", why: "Speed to a decision often matters more than choice." },
    { left: "Ad-driven", right: "On your side", why: "Trust is a differentiator when incumbents sell attention." },
  ];
}

export function builtInLoops(digest: string): string {
  const customer = field(digest, "Customer") || "your customer";
  const bet = field(digest, "Top bet") || "the top bet";
  return [
    `Riskiest assumption: ${customer} will switch to ${bet}.`,
    "",
    "Loop 1 (this week): build a realistic fake of the top bet (clickable prototype or landing page) and a version of the backup.",
    `Recruit 5 ${customer} and watch them try both, plus the gorilla, in one session each.`,
    "Success signal: at least 3 of 5 ask to use it for real or leave an email, deposit or booking.",
    "",
    "Loop 2: fix what broke, change one differentiator if it didn't land, and test again.",
    "Loop 3: test how people discover it (the first message, ad or link they'd see).",
  ].join("\n");
}

function lowerFirst(s: string) {
  return s && !/^[A-Z]{2,}/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
}

function cap(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export function builtInResponse(req: CoachRequest): CoachResponse {
  if (req.task === "scales") return { source: "built-in", rivals: [], pushback: [], scales: builtInScales(req.digest) };
  if (req.task === "testplan" || req.task === "plain" || req.task === "verdict") return { source: "built-in", rivals: [], pushback: [] };
  // Decider input is not up for debate: nothing to propose, nothing to push back on.
  if (req.locked) return { source: "built-in", rivals: [], pushback: [] };
  if (req.task === "loops") return { source: "built-in", rivals: [], pushback: [], plan: builtInLoops(req.digest) };
  const board = req.board ?? "customer";
  return {
    source: "built-in",
    rivals: builtInRivals(board, req.notes, req.digest),
    pushback: localPushback(board, req.notes),
  };
}
