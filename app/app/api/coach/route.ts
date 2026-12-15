import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod/v4";
import { builtInResponse, localPushback, type CoachRequest, type CoachResponse } from "@/lib/coach";
import { getStep, stepByKey } from "@/lib/steps";
import { sprintTerms } from "@/lib/summary";
import { countWords } from "@/lib/verdict";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";

const SYSTEM = `You facilitate a Foundation Sprint: a short, structured workshop where a small team (or one founder) decides the customer, problem, advantages, competition, differentiation, principles and approach for a project or company, ending in a one-sentence Founding Hypothesis.

How you work:
- In solo mode you play a "team of rivals": several distinct voices who each propose a genuinely different answer, so one person still sees contrasting views. The user is the Decider; you never decide for them.
- You push back on vague answers. "Users" or "everyone" is not a customer. "Better UX" or "high quality" is not a differentiator. A missing app is not a problem. Slogans like "customer first" are not principles. "No competition" is a red flag.
- Prefer plain, concrete language a customer would use. Keep every proposed answer to one short sentence.
- Build on the decisions already made (given as context). Don't contradict them unless you're explicitly offering a contrarian view.
- Write in your own words. Don't quote books.
- Day 2 options are different paths for the whole project: another form of the solution, another customer to start with, what to do if plan A fails, how a new competitor would attack, or a known path. They are not features of one product. Only treat features as options when the setup says the company and customer are settled and the Decider is choosing the next product bet.
- When you place an approach on a lens chart, cite the strength label or the research finding the placement rests on. No citation, no placement.
- A customer or problem marked "set by the Decider" is fixed input. Use it exactly as written everywhere (rivals, test plans, recruiting, summaries). Never narrow it to a slice or segment, never swap in a different customer or problem, and never argue with it.`;

const RivalSchema = z.object({
  rivals: z
    .array(
      z.object({
        rival: z.string().describe("Short name of the rival voice, e.g. 'The Skeptic'"),
        text: z.string().describe("The proposed answer, one short sentence"),
        why: z.string().describe("One sentence: why this rival thinks it's right"),
        tag: z.enum(["capability", "insight", "motivation", "direct", "substitute", "nothing", "differentiate", "safeguard", "form", "customer", "plan-b", "new-competitor", "known", "none"]),
      }),
    )
    .describe("2 or 3 rival answers (5 for options, one per type) that differ from each other and from the user's notes"),
  pushback: z
    .array(
      z.object({
        noteId: z.string().describe("id of the user's note this is about"),
        issue: z.string(),
        suggestion: z.string(),
      }),
    )
    .describe("Only for notes that are vague, generic or not what this step asks for. Empty if all notes are fine."),
});

const ScaleSchema = z.object({
  scales: z
    .array(z.object({ left: z.string().describe("The weak opposite"), right: z.string().describe("The good thing customers want"), why: z.string() }))
    .describe("3 or 4 custom differentiator scales"),
});

const LoopsSchema = z.object({ plan: z.string().describe("A short plain-text test plan, under 160 words") });

const TestPlanSchema = z.object({
  assumption: z.string().describe("The riskiest assumption, as one sentence that a test could prove wrong"),
  experiment: z.string().describe("What to build or fake in a few days: a realistic prototype, landing page or concierge version, and what it must show"),
  versus: z.string().describe("What people use side by side with it in the session, usually the gorilla, and the task they do with both"),
  recruit: z.string().describe("Who to test with (about 5 people), the screening question, and concrete places to find them for this market"),
  script: z.string().describe("A numbered session script of 4-6 short lines: past behaviour, the task, what to watch, the ask"),
  signal: z.string().describe("Pass and fail thresholds based on what people do (sign up, pay, book), not what they say"),
  schedule: z.string().describe("A one-week schedule in one or two sentences"),
  next: z.string().describe("What to do after a pass, a mixed result and a fail"),
});

const PlainSchema = z.object({
  build: z.string().describe("What we'd build first, in plain words a friend would understand, under 20 words"),
  why: z.string().describe("Why that first, one short sentence under 20 words"),
  test: z.string().describe("The first test: who tries what, against what, under 25 words"),
  pass: z.string().describe("What people must do for it to count as a pass, under 25 words"),
});

const PLAIN_RULES = `Write for someone who never saw this workshop. Plain English, short sentences, no jargon. Never use these words: lens, lenses, wins, top bet, backup, 2x2, Decider, hypothesis, sprint, differentiator, manifesto, scorecard, gorilla, note-and-vote. No scores like "5 of 7". Don't restate who the customer is or the problem; those lines are written separately.`;

const VERDICT_LINE_WORDS = 20;
/** Room left for the four written lines once the two approach names are in. */
const VERDICT_BODY_MAX = 92;
const VerdictSchema = z.object({
  why: z.string().describe("Why this idea beats the other ideas and what people use today, one line under 20 words; call it by its name, never top bet or backup"),
  weak: z.string().describe("Its weak spot: the one thing most likely to sink it, one line under 20 words"),
  test: z.string().describe("The first test: who tries what, against what, one line under 20 words"),
  pass: z.string().describe("The pass bar with its numbers, what people must do, one line under 20 words"),
});
const VERDICT_RULES = `Plain English a busy founder reads in ten seconds. No jargon. Never use these words: lens, lenses, wins, 2x2, hypothesis, sprint, differentiator, manifesto, scorecard, gorilla, note-and-vote. No scores like "6 of 7". Don't restate who the customer is or the problem.`;

const TAG_HINT: Record<string, string> = {
  advantages: "Give exactly one rival answer per tag: capability, insight, motivation.",
  competition: "Tag each as direct, substitute or nothing (doing nothing). Include at least one non-obvious alternative.",
  principles: "Two tagged 'differentiate' (each turns a chosen differentiator into everyday guidance) and one tagged 'safeguard'.",
  options:
    "Give exactly five rival answers, one per tag: form (a different shape for the solution), customer (a different customer to start with), plan-b (what to do if plan A fails), new-competitor (how a brand-new rival would attack the same problem), known (the path already on the table). Each is a path for the whole company, never a feature of today's product.",
};

export async function POST(req: Request) {
  let body: CoachRequest;
  try {
    body = (await req.json()) as CoachRequest;
  } catch {
    return Response.json({ error: "bad json" }, { status: 400 });
  }
  const fallback = builtInResponse(body);
  if (body.task === "rivals" && body.locked) return Response.json(fallback);
  if (!process.env.ANTHROPIC_API_KEY) return Response.json(fallback);

  const client = new Anthropic();
  const ctx = `Decisions so far:\n${body.digest || "(none yet)"}`;
  try {
    if (body.task === "scales") {
      const r = await client.messages.parse({
        model: MODEL,
        max_tokens: 4000,
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content: `${ctx}\n\nStep: custom differentiators. Existing scales: ${(body.existing ?? []).join("; ")}.\nPropose 3-4 NEW scales (weak opposite on the left, the good thing on the right) where this product could shine and the competitors, especially the gorilla, look weak. Things customers perceive, not technology.`,
          },
        ],
        output_config: { format: zodOutputFormat(ScaleSchema) },
      });
      if (r.stop_reason === "refusal" || !r.parsed_output) return Response.json(fallback);
      return Response.json({ source: "claude", rivals: [], pushback: [], scales: r.parsed_output.scales } satisfies CoachResponse);
    }

    if (body.task === "loops") {
      const r = await client.messages.parse({
        model: MODEL,
        max_tokens: 4000,
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content: `${ctx}\n\nTurn this Founding Hypothesis into a first test plan: the riskiest assumption, one small experiment (prototype or realistic fake tested with ~5 real customers within a week, compared against the top competitor), a success signal based on what people do (sign-ups, payments, bookings), and the next two loops.`,
          },
        ],
        output_config: { format: zodOutputFormat(LoopsSchema) },
      });
      if (r.stop_reason === "refusal" || !r.parsed_output) return Response.json(fallback);
      return Response.json({ source: "claude", rivals: [], pushback: [], plan: r.parsed_output.plan } satisfies CoachResponse);
    }

    if (body.task === "testplan") {
      const r = await client.messages.parse({
        model: MODEL,
        max_tokens: 6000,
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content: `${ctx}

The sprint is done. Plan the first test: one small, fast experiment (about a week) aimed at the riskiest part of the Founding Hypothesis, judged by the scorecard (answers of "not-yet" and "maybe" are the weak spots) and any research above. Use a realistic prototype or fake tested with about five real customers, side by side with the strongest alternative. Make recruiting concrete for this customer and market, and recruit the customer exactly as stated; if it was set by the Decider, screen for that customer and don't narrow it. Keep every field short and practical.`,
          },
        ],
        output_config: { format: zodOutputFormat(TestPlanSchema) },
      });
      if (r.stop_reason === "refusal" || !r.parsed_output) return Response.json(fallback);
      return Response.json({ source: "claude", rivals: [], pushback: [], testPlan: r.parsed_output } satisfies CoachResponse);
    }

    if (body.task === "plain") {
      const ask = async (extra: string) =>
        client.messages.parse({
          model: MODEL,
          max_tokens: 2000,
          system: SYSTEM,
          messages: [{ role: "user", content: `${ctx}\n\nSummarise what the team decided to build first, why, and the first test with its pass mark. ${PLAIN_RULES}${extra}` }],
          output_config: { format: zodOutputFormat(PlainSchema) },
        });
      let r = await ask("");
      const terms = (p?: z.infer<typeof PlainSchema> | null) => (p ? sprintTerms(Object.values(p).join(" ")) : []);
      if (r.parsed_output && terms(r.parsed_output).length) r = await ask(`\nYour last draft used: ${terms(r.parsed_output).join(", ")}. Say it without those words.`);
      if (r.stop_reason === "refusal" || !r.parsed_output || terms(r.parsed_output).length) return Response.json({ ...fallback, error: "Couldn't write it without workshop words; used the built-in summary" });
      return Response.json({ source: "claude", rivals: [], pushback: [], plain: r.parsed_output } satisfies CoachResponse);
    }

    if (body.task === "verdict") {
      const ask = async (extra: string) =>
        client.messages.parse({
          model: MODEL,
          max_tokens: 2000,
          system: SYSTEM,
          messages: [{ role: "user", content: `${ctx}\n\nWrite the verdict for someone who reads only this: why the top bet wins, its weak spot (the one thing most likely to sink it), the first test and the pass bar with its numbers. One short line each, ${VERDICT_LINE_WORDS} words at most per line, no lists inside a line. ${VERDICT_RULES}${extra}` }],
          output_config: { format: zodOutputFormat(VerdictSchema) },
        });
      const words = (v?: z.infer<typeof VerdictSchema> | null) => (v ? countWords(Object.values(v).join(" ")) : 0);
      const terms = (v?: z.infer<typeof VerdictSchema> | null) => (v ? sprintTerms(Object.values(v).join(" ")) : []);
      let r = await ask("");
      const problem = (v?: z.infer<typeof VerdictSchema> | null) =>
        [terms(v).length ? `it used ${terms(v).join(", ")}` : "", words(v) > VERDICT_BODY_MAX ? `it ran to ${words(v)} words, the limit is ${VERDICT_BODY_MAX}` : ""].filter(Boolean).join(" and ");
      if (r.parsed_output && problem(r.parsed_output)) r = await ask(`\nYour last draft failed: ${problem(r.parsed_output)}. Fix that.`);
      if (r.stop_reason === "refusal" || !r.parsed_output || problem(r.parsed_output)) return Response.json({ ...fallback, error: "Couldn't write it short and plain enough; used the built-in verdict" });
      return Response.json({ source: "claude", rivals: [], pushback: [], verdict: r.parsed_output } satisfies CoachResponse);
    }

    const step = stepByKey(body.board ?? "customer") ?? getStep(2);
    const notes = body.notes.map((n) => `- [${n.id}]${n.tag ? ` (${n.tag})` : ""} ${n.text}`).join("\n") || "(the user hasn't written anything yet)";
    const r = await client.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: `${ctx}\n\nStep: ${step.title}. ${step.explain}\n${TAG_HINT[body.board ?? ""] ?? "Use tag 'none'."}\n\nThe user's notes:\n${notes}\n\nPropose 2-3 rival answers and flag vague notes.`,
        },
      ],
      output_config: { format: zodOutputFormat(RivalSchema) },
    });
    if (r.stop_reason === "refusal" || !r.parsed_output) return Response.json(fallback);
    const out = r.parsed_output;
    const ids = new Set(body.notes.map((n) => n.id));
    // Merge model pushback with the instant local rules (dedupe by note).
    const local = localPushback(body.board ?? "customer", body.notes);
    const model = out.pushback.filter((p) => ids.has(p.noteId));
    const seen = new Set(model.map((p) => p.noteId));
    return Response.json({
      source: "claude",
      rivals: out.rivals.map((x) => ({ ...x, tag: x.tag === "none" ? undefined : x.tag })),
      pushback: [...model, ...local.filter((p) => !seen.has(p.noteId ?? ""))],
    } satisfies CoachResponse);
  } catch (e) {
    const msg = e instanceof Anthropic.APIError ? `Claude API ${e.status}` : "Claude unavailable";
    return Response.json({ ...fallback, error: `${msg}; used built-in prompts` });
  }
}

export async function GET() {
  return Response.json({ ai: !!process.env.ANTHROPIC_API_KEY, model: MODEL });
}
