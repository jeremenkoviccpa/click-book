// Turning a web-search answer from Claude into numbered sources and notes. Pure functions,
// so the parsing is tested without calling the API.

import type { CompetitorFinding, KeywordStat, ResearchResult, SiteStats, Source } from "./types";

/** Body of POST /api/research. */
export interface ResearchRequest {
  kind: ResearchResult["kind"];
  /** Earlier decisions, as "Key: value" lines. */
  digest: string;
  /** Competitors the user already listed (competition). */
  known?: string[];
  /** Approaches to research (approaches). */
  approaches?: { id: string; text: string; summary?: string }[];
}

/** The parts of a Messages API content block this module reads. */
export type ResearchBlock =
  | { type: "text"; text: string; citations?: Array<{ type: string; url?: string; title?: string | null }> | null }
  | { type: "web_search_tool_result"; content: Array<{ type: string; url?: string; title?: string }> | { type: string; error_code?: string } }
  | { type: string; [k: string]: unknown };

/** Strips tracking bits so the same page isn't listed twice. */
export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (/^utm_|^ref$|^fbclid$|^gclid$/i.test(k)) u.searchParams.delete(k);
    return u.toString().replace(/\/$/, "");
  } catch {
    return url;
  }
}

/** "https://www.beliapp.com/x" -> "beliapp.com" */
export function domainOf(url: string): string {
  try {
    return new URL(/^https?:\/\//.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Collects every page Claude cited or saw in search results, cited ones first, without
 * duplicates. Cited pages are the ones the written findings actually lean on.
 */
export function collectSources(blocks: ResearchBlock[], limit = 30): Source[] {
  const cited: Source[] = [];
  const seen: Source[] = [];
  for (const b of blocks) {
    if (b.type === "text" && Array.isArray(b.citations)) {
      for (const c of b.citations) if (c.url) cited.push({ url: c.url, title: c.title || domainOf(c.url) });
    }
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
      for (const r of b.content) if (r.type === "web_search_result" && r.url) seen.push({ url: r.url, title: r.title || domainOf(r.url) });
    }
  }
  const out: Source[] = [];
  const keys = new Set<string>();
  for (const s of [...cited, ...seen]) {
    const k = normalizeUrl(s.url);
    if (keys.has(k)) continue;
    keys.add(k);
    out.push({ url: s.url, title: s.title.trim() || domainOf(s.url) });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * The written findings with each citation replaced by a [n] marker that points into
 * `sources`, so a second call can refer to sources by number.
 */
export function researchNotes(blocks: ResearchBlock[], sources: Source[]): string {
  const index = new Map(sources.map((s, i) => [normalizeUrl(s.url), i + 1]));
  let out = "";
  for (const b of blocks) {
    if (b.type !== "text") continue;
    out += b.text;
    if (Array.isArray(b.citations) && b.citations.length) {
      const marks = [...new Set(b.citations.map((c) => (c.url ? index.get(normalizeUrl(c.url)) : undefined)).filter(Boolean))];
      if (marks.length) out += ` [${marks.join("][")}]`;
    }
  }
  return out.trim();
}

export function sourceList(sources: Source[]): string {
  return sources.map((s, i) => `[${i + 1}] ${s.title} — ${s.url}`).join("\n");
}

/** Keeps only source numbers that exist, converted to 0-based indexes. */
export function toIndexes(nums: number[], sources: Source[]): number[] {
  return [...new Set(nums.filter((n) => Number.isInteger(n) && n >= 1 && n <= sources.length).map((n) => n - 1))];
}

export function compactNumber(n?: number): string {
  if (n === undefined || n === null || Number.isNaN(n)) return "–";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}k`;
  return String(Math.round(n));
}

export function statsLine(s?: SiteStats): string {
  if (!s) return "";
  if (s.error) return `Ahrefs: ${s.error}`;
  const parts = [];
  if (s.orgTraffic !== undefined) parts.push(`${compactNumber(s.orgTraffic)} organic visits/mo`);
  if (s.orgKeywords !== undefined) parts.push(`${compactNumber(s.orgKeywords)} keywords`);
  if (s.domainRating !== undefined) parts.push(`DR ${Math.round(s.domainRating)}`);
  return parts.length ? `${s.domain}: ${parts.join(" · ")}` : "";
}

export function keywordLine(k: KeywordStat): string {
  const parts = [`"${k.keyword}" (${k.country.toUpperCase()})`, `${compactNumber(k.volume)} searches/mo`];
  if (k.difficulty !== undefined) parts.push(`KD ${k.difficulty}`);
  if (k.cpc !== undefined) parts.push(`$${(k.cpc / 100).toFixed(2)} CPC`);
  return parts.join(" · ");
}

/** Note text for a competitor found on the web. */
export function competitorNote(c: CompetitorFinding): string {
  return c.what ? `${c.name}: ${c.what}` : c.name;
}

/** Short text version of the research, passed to later steps as context. */
export function researchDigest(r?: Partial<Record<ResearchResult["kind"], ResearchResult>>): string {
  if (!r) return "";
  const lines: string[] = [];
  const comp = r.competition;
  if (comp?.competitors?.length) {
    lines.push(`Web research on competitors: ${comp.summary}`);
    for (const c of comp.competitors) lines.push(`- ${c.name} (${c.kind}): ${c.angle}${c.stats ? ` [${statsLine(c.stats)}]` : ""}`);
  }
  const app = r.approaches;
  if (app?.approaches?.length) {
    lines.push(`Web research on approaches: ${app.summary}`);
    for (const a of app.approaches) {
      const kw = a.keywords.map(keywordLine).join("; ");
      lines.push(`- ${a.optionId}: customer: ${a.customer} growth: ${a.growth}${kw ? ` keywords: ${kw}` : ""}`);
    }
  }
  return lines.join("\n");
}

/**
 * Maps the ids the model returned for researched approaches back to our option ids.
 * Models sometimes wrap the id in brackets, add spaces, or return the approach text;
 * an exact-match filter then drops every approach without a word. Falls back to list
 * order when the counts match and nothing else matched. Returns undefined where unknown.
 */
export function matchApproachIds(returned: string[], known: { id: string; text: string }[]): (string | undefined)[] {
  const norm = (x: string) => x.trim().replace(/^\[|\]$/g, "").trim().toLowerCase();
  const byId = new Map(known.map((k) => [norm(k.id), k.id]));
  const byText = new Map(known.map((k) => [norm(k.text), k.id]));
  const out = returned.map((r) => {
    const n = norm(r);
    return byId.get(n) ?? byText.get(n) ?? known.find((k) => n.includes(norm(k.id)))?.id;
  });
  const used = new Set(out.filter(Boolean));
  if (returned.length === known.length && used.size === 0) return known.map((k) => k.id);
  // Don't map two results to the same option.
  const seen = new Set<string>();
  return out.map((id) => (id && !seen.has(id) ? (seen.add(id), id) : undefined));
}

/**
 * Only the sources the structured findings point at (competitors' and approaches' source
 * numbers), in first-cited order, without duplicate URLs. The raw list also holds every
 * page a search happened to return, which reads as noise on a one-pager.
 */
export function citedSources(results: Array<ResearchResult | undefined>): Source[] {
  const out: Source[] = [];
  const keys = new Set<string>();
  for (const r of results) {
    if (!r) continue;
    const idx = [...(r.competitors ?? []), ...(r.approaches ?? [])].flatMap((x) => x.sources);
    for (const i of idx) {
      const s = r.sources[i];
      if (!s) continue;
      const k = normalizeUrl(s.url);
      if (keys.has(k)) continue;
      keys.add(k);
      out.push(s);
    }
  }
  return out;
}
