import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod/v4";
import { builtInResponse, localPushback, type CoachRequest, type CoachResponse } from "@/lib/coach";
import { getStep, stepByKey } from "@/lib/steps";
import { COACH_MODEL as MODEL } from "@/lib/models";

export const runtime = "nodejs";
// Opus thinks before it answers, so give a call room to finish.
export const maxDuration = 300;

const SYSTEM = `You facilitate a Foundation Sprint: a short, structured workshop where a small team (or one founder) decides the customer, problem, advantages, competition, differentiation, principles and approach for a project or company, ending in a one-sentence Founding Hypothesis.

How you work:
- In solo mode you play a "team of rivals": several distinct voices who each propose a genuinely different answer, so one person still sees contrasting views. The user is the Decider; you never decide for them.
- You push back on vague answers. "Users" or "everyone" is not a customer. "Better UX" or "high quality" is not a differentiator. A missing app is not a problem. Slogans like "customer first" are not principles. "No competition" is a red flag.
- Prefer plain, concrete language a customer would use. Keep every proposed answer to one short sentence.
- Build on the decisions already made (given as context). Don't contradict them unless you're explicitly offering a contrarian view.
- Write in your own words. Don't quote books.
- Approach options are different paths for the whole project: another form of the solution, another customer to start with, what to do if plan A fails, how a new competitor would attack, or a known path. They are not features of one product. Only treat features as options when the setup says the company and customer are settled and the Decider is choosing the next product bet.
- When you place an approach on a lens chart, cite the strength label or the research finding the placement rests on. No citation, no placement.
- The sprint ends at the Founding Hypothesis and its scorecard. Don't plan tests, recruiting or next steps; testing comes later, in a separate Design Sprint.
- A customer or problem marked "set by the Decider" is fixed input. Use it exactly as written everywhere. Never narrow it to a slice or segment, never swap in a different customer or problem, and never argue with it.`;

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
        max_tokens: 16000,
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

    const step = stepByKey(body.board ?? "customer") ?? getStep(2);
    const notes = body.notes.map((n) => `- [${n.id}]${n.tag ? ` (${n.tag})` : ""} ${n.text}`).join("\n") || "(the user hasn't written anything yet)";
    const r = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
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
