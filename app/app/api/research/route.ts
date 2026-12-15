import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod/v4";
import { ahrefsEnabled, keywordStats, siteStats } from "@/lib/ahrefs";
import { approachLetter, approachList, collectSources, domainOf, researchNotes, sourceList, toIndexes, type ResearchBlock, type ResearchRequest } from "@/lib/research";
import type { ApproachEvidence, CompetitorFinding, ResearchResult } from "@/lib/types";

export const runtime = "nodejs";
// Web research takes a while: several searches, then a second pass to structure it.
export const maxDuration = 300;

const MODEL = process.env.CLAUDE_RESEARCH_MODEL || process.env.CLAUDE_MODEL || "claude-haiku-5-5";

const SYSTEM = `You are the research assistant for a Foundation Sprint, a workshop where a founder decides who a new product is for, what problem it solves, who it competes with and which approach to bet on.

Research on the web before answering. Be thorough and concrete:
- Prefer primary and recent sources: the product's own site, app store listings, pricing pages, reputable press, founder interviews, public data. Say when something is older than a year.
- Name real products and companies. Never invent one; if you can't find evidence, say so.
- Look past the obvious: substitutes, manual workarounds and "doing nothing" compete too.
- Keep the customer and market from the context in mind (city, country, who they are).
- Write findings in your own words and cite the pages they come from.`;

const CompetitionSchema = z.object({
  summary: z.string().describe("2-3 sentences: how this customer solves the problem today and where the gap is"),
  competitors: z
    .array(
      z.object({
        name: z.string().describe("Product, company or workaround name"),
        kind: z.enum(["direct", "substitute", "nothing"]).describe("direct competitor, substitute/workaround, or doing nothing"),
        what: z.string().describe("One sentence: what it is and how this customer uses it today"),
        angle: z.string().describe("One sentence: where it's strong or weak for this customer, with a fact if you have one"),
        domain: z.string().describe("Main website domain, e.g. example.com. Empty string for workarounds or doing nothing"),
        sources: z.array(z.number().int()).describe("Numbers of the sources that support this, from the list"),
      }),
    )
    .describe("4 to 8 alternatives, most important first, including any the team listed that the research supports"),
});

const approachSchema = (letters: [string, ...string[]]) => z.object({
  summary: z.string().describe("2-3 sentences comparing the approaches on the evidence"),
  country: z.string().describe("Two-letter code of the main market for search-volume data, e.g. us"),
  approaches: z.array(
    z.object({
      optionId: z.enum(letters).describe("The approach's letter exactly as given, e.g. A"),
      customer: z.string().describe("Customer lens: evidence on whether it would really fix the problem and be easy to use"),
      pragmatic: z.string().describe("Pragmatic lens: evidence on how fast and cheap it is to build (lookalikes, available APIs, data)"),
      growth: z.string().describe("Growth lens: evidence of demand and how people would find it"),
      money: z.string().describe("Money lens: what lookalikes charge and how they make money"),
      lookalikes: z.array(z.string()).describe("Existing or failed products that resemble this approach, with one fact each"),
      searchPhrases: z.array(z.string()).describe("2-3 short phrases a customer would type into Google when they have this need"),
      sources: z.array(z.number().int()).describe("Numbers of the sources used, from the list"),
    }),
  ),
});

function searchPrompt(body: ResearchRequest): string {
  const ctx = `Context from the sprint so far:\n${body.digest || "(none)"}`;
  if (body.kind === "competition") {
    return `${ctx}

The team already listed these alternatives: ${body.known?.length ? body.known.join("; ") : "(none yet)"}.

Research how this customer solves this problem today. Cover direct competitors, substitutes and manual workarounds, and doing nothing. Check the ones the team listed and look for important ones they missed, including anything launched or changed in the last 12 months. For each, find what it is, who uses it, recent moves, pricing if relevant, and where it falls short for this customer. Then say which one is the "800-pound gorilla" (the default choice) and why.`;
  }
  const list = approachList(body.approaches ?? []);
  return `${ctx}

The team is choosing between these approaches:
${list}

For each approach, research evidence for four lenses: Customer (would it really fix the problem; are lookalikes loved or abandoned?), Pragmatic (how fast and cheap to build; existing APIs, data, regulations), Growth (signs of demand; how people would discover it), Money (what lookalikes charge, business models that work). Name lookalikes that exist or failed. Be specific and cite sources.`;
}

export async function POST(req: Request) {
  let body: ResearchRequest;
  try {
    body = (await req.json()) as ResearchRequest;
  } catch {
    return Response.json({ error: "bad json" }, { status: 400 });
  }
  if (body.kind !== "competition" && body.kind !== "approaches") return Response.json({ error: "unknown kind" }, { status: 400 });
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: "Web research needs ANTHROPIC_API_KEY on the server. Add it in Vercel (or app/.env.local) and reload." }, { status: 503 });
  }

  const client = new Anthropic();
  const notes: string[] = [];
  try {
    // 1. Search the web. The answer is free text with citations.
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: searchPrompt(body) }];
    const blocks: Anthropic.ContentBlock[] = [];
    let resp = await client.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 8 }],
      messages,
    });
    blocks.push(...resp.content);
    // A long search turn can pause; send it back unchanged and the server carries on.
    for (let i = 0; i < 4 && resp.stop_reason === "pause_turn"; i++) {
      messages.push({ role: "assistant", content: resp.content });
      resp = await client.messages.create({
        model: MODEL,
        max_tokens: 16000,
        system: SYSTEM,
        tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 8 }],
        messages,
      });
      blocks.push(...resp.content);
    }
    if (resp.stop_reason === "refusal") return Response.json({ error: "Claude declined this research request." }, { status: 502 });
    if (resp.stop_reason === "pause_turn") notes.push("The search was cut short; results may be incomplete.");

    const sources = collectSources(blocks as unknown as ResearchBlock[]);
    const findings = researchNotes(blocks as unknown as ResearchBlock[], sources);
    if (!findings) return Response.json({ error: "The web search came back empty. Try again." }, { status: 502 });

    // 2. Structure the findings. No tools here, so structured output is allowed.
    const approachesBlock = body.kind === "approaches" ? `\n\nThe approaches, by letter (use these letters as optionId, one entry per approach):\n${approachList(body.approaches ?? [])}` : "";
    const structurePrompt = `Research findings (numbers in brackets point to the sources below):\n\n${findings}\n\nSources:\n${sourceList(sources)}${approachesBlock}\n\nOrganise these findings. Use only facts from the findings; cite source numbers.`;
    const base = { model: MODEL, max_tokens: 8000, system: SYSTEM, messages: [{ role: "user" as const, content: structurePrompt }] };

    const result: ResearchResult = {
      kind: body.kind,
      at: new Date().toISOString(),
      model: MODEL,
      summary: "",
      sources,
      ahrefs: ahrefsEnabled(),
      notes,
    };

    if (body.kind === "competition") {
      const r = await client.messages.parse({ ...base, output_config: { format: zodOutputFormat(CompetitionSchema) } });
      if (r.stop_reason === "refusal" || !r.parsed_output) return Response.json({ error: "Couldn't organise the research. Try again." }, { status: 502 });
      const competitors: CompetitorFinding[] = r.parsed_output.competitors.map((c) => ({
        name: c.name,
        kind: c.kind,
        what: c.what,
        angle: c.angle,
        domain: c.domain ? domainOf(c.domain) || undefined : undefined,
        sources: toIndexes(c.sources, sources),
      }));
      if (ahrefsEnabled()) {
        const withSite = competitors.filter((c) => c.domain).slice(0, 6);
        const stats = await Promise.all(withSite.map((c) => siteStats(c.domain!)));
        withSite.forEach((c, i) => (c.stats = stats[i]));
        if (stats.length && stats.every((s) => s.error)) notes.push(`Ahrefs didn't return site data (${stats[0].error}).`);
      } else {
        notes.push("Add AHREFS_API_KEY to show each competitor's organic traffic and Domain Rating.");
      }
      result.summary = r.parsed_output.summary;
      result.competitors = competitors;
      return Response.json(result);
    }

    const opts = body.approaches ?? [];
    if (!opts.length) return Response.json({ error: "No approaches to research." }, { status: 400 });
    const letters = opts.map((_, i) => approachLetter(i)) as [string, ...string[]];
    const r = await client.messages.parse({ ...base, output_config: { format: zodOutputFormat(approachSchema(letters)) } });
    if (r.stop_reason === "refusal" || !r.parsed_output) return Response.json({ error: "Couldn't organise the research. Try again." }, { status: 502 });
    const out = r.parsed_output;
    let kw: Awaited<ReturnType<typeof keywordStats>> = { stats: [] };
    if (ahrefsEnabled()) {
      kw = await keywordStats(out.approaches.flatMap((a) => a.searchPhrases), out.country);
      if (kw.error) notes.push(`Ahrefs didn't return keyword data (${kw.error}).`);
    } else {
      notes.push("Add AHREFS_API_KEY to show monthly search volume for each approach.");
    }
    const idByLetter = new Map(opts.map((o, i) => [approachLetter(i), o.id]));
    const seen = new Set<string>();
    const approaches: ApproachEvidence[] = out.approaches
      .map((a) => ({ a, id: idByLetter.get(a.optionId) }))
      .filter((x): x is { a: (typeof out.approaches)[number]; id: string } => !!x.id && !seen.has(x.id) && !!seen.add(x.id))
      .map(({ a, id }) => {
        const phrases = new Set(a.searchPhrases.map((p) => p.trim().toLowerCase()));
        return {
          optionId: id,
          customer: a.customer,
          pragmatic: a.pragmatic,
          growth: a.growth,
          money: a.money,
          lookalikes: a.lookalikes,
          keywords: kw.stats.filter((k) => phrases.has(k.keyword.toLowerCase())),
          sources: toIndexes(a.sources, sources),
        };
      });
    const missing = opts.map((o, i) => (seen.has(o.id) ? "" : approachLetter(i))).filter(Boolean);
    if (missing.length) notes.push(`No evidence came back for approach ${missing.join(", ")}. Run the research again to fill ${missing.length > 1 ? "them" : "it"} in.`);
    result.summary = out.summary;
    result.approaches = approaches;
    return Response.json(result);
  } catch (e) {
    const msg = e instanceof Anthropic.APIError ? `Claude API error ${e.status}` : e instanceof Error ? e.message : "Research failed";
    return Response.json({ error: msg }, { status: 502 });
  }
}

export async function GET() {
  return Response.json({ web: !!process.env.ANTHROPIC_API_KEY, ahrefs: ahrefsEnabled(), model: MODEL });
}
