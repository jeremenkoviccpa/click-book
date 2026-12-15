# Click Book agent: Foundation Sprint facilitator

Nick's ask (Teams, Dec 9): "Let's make the agent for the click book with all the exercises. Someone can go through the foundation sprint with the agent as the facilitator, but give flexibility to spend more or less time on something as needed."

Source: `source/Click Book/` (104 page screenshots of *Click* by Jake Knapp and John Zeratsky). The book stays read only. The agent paraphrases the method in its own words and never ships book text.

## The method in 10 lines
1. A tiny team (max 5) including the Decider, one Facilitator. Can also run solo. The app sets no clock: spend as long as each step needs.
2. Everything uses Note-and-Vote: everyone writes answers alone, all answers go up, silent voting, short debate if needed, then the Decider picks.
3. Basics: customer, problem, advantages (one capability, one insight, one motivation), competitors (direct, substitutes, do nothing, plus the one "800-pound gorilla").
4. Differentiation: score yourself vs competitors on the classic scales (fast, easy, cheap, focused, simple, integrated, automatic, smart), invent custom scales, vote, the Decider picks two.
5. Build a 2x2 differentiation chart from the two strongest scales, where you're alone in the top right and competitors are far away.
6. Write 3-ish practical principles (how to deliver the differentiation, plus safeguards). 2x2 + principles = the Mini Manifesto.
7. Approach: list 3 to 7 options (including "what if plan A fails" and other customers), write a one-page summary for each.
8. Magic Lenses: plot every option on 4 charts (customer, pragmatic, growth, money), then 2 to 4 custom charts from the Decider's criteria, then on the differentiation 2x2.
9. Zoom out, look for the option that keeps winning. The Decider picks a top bet and a backup.
10. Founding Hypothesis, one sentence: if we help [customer] solve [problem] with [approach], they will choose it over [competitors] because our solution is [differentiators]. The sprint ends here, with the scorecard. Next: test the hypothesis with a Design Sprint.

## Agent steps

No timeboxes, day labels or breaks: the steps run in order, grouped as in the book. Setup asks only for the project, the Decider and a short context; the customer and problem can be prefilled, and a sprint can run only the Differentiation or only the Approach part.

| # | Group | Step | Output |
|---|---|---|---|
| 0 | Setup | Setup: project, Decider, context | Project and Decider |
| 1 | Setup | Reset: get started not perfect, work alone together | Ground rules |
| 2 | Basics | Customer (Note-and-Vote) | 1 customer |
| 3 | Basics | Problem (Note-and-Vote) | 1 problem |
| 4 | Basics | Advantages, one of each kind | Capability, insight, motivation |
| 5 | Basics | Competition: direct, workarounds, do nothing | 3 to 5 + the gorilla |
| 6 | Basics | Basics one-pager | Basics card |
| 7 | Differentiation | Classic differentiators | Scored sliders |
| 8 | Differentiation | Custom differentiators | Custom sliders |
| 9 | Differentiation | Pick differentiators | 2 axes |
| 10 | Differentiation | 2x2 chart | Differentiation 2x2 |
| 11 | Differentiation | Principles | ~3 principles |
| 12 | Differentiation | Mini Manifesto | Mini Manifesto |
| 13 | Approach | Options | 3 to 7 approaches |
| 14 | Approach | Approach summaries | Summaries |
| 15 | Approach | Strengths | Labels |
| 16 | Approach | Magic Lenses | 4 charts |
| 17 | Approach | Custom lenses + the 2x2 as a lens | Custom charts |
| 18 | Approach | Decide | Bet + backup |
| 19 | Hypothesis | Founding Hypothesis and scorecard. End of the sprint | Hypothesis + scorecard |

The report's page 1 holds only what the sprint produced: the Founding Hypothesis, the top bet and backup with their one-line summaries, and the 2x2. It ends with one line: "Next: test the hypothesis with a Design Sprint."

## How it facilitates
- No clock: the user can skip ahead or come back to any step. Nothing is locked.
- Asks the questions the method asks and pushes back on vague answers ("users" is not a customer, "better UX" is not a differentiator).
- Solo mode: the agent plays the "team of rivals". It proposes alternative answers for each Note-and-Vote so one person still gets contrasting views, and the user is the Decider.
- Team mode: each person answers alone on their own device, answers show anonymously, everyone votes, the Decider decides.
- Keeps every earlier decision in context, so later steps (lenses, hypothesis) build on them.

## What you get at the end
One Foundation Sprint report per project: Basics, the differentiation 2x2, principles, Mini Manifesto, approach summaries, the lens charts, top bet and backup, and the Founding Hypothesis with its scorecard. Saved, reopenable, and any step can be redone.

## Running it

```
cd app && npm install && npm run dev   # http://localhost:3007
npm test && npm run typecheck
```

Environment (`app/.env` locally, Project Settings → Environment Variables on Vercel):

| Variable | Needed | Default | What it does |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | For AI help | none | Without it the app runs on built-in prompts: no AI rivals, no web research. |
| `CLAUDE_MODEL` | No | `claude-opus-5-5` | The facilitator: rival answers, pushback, custom scales. |
| `CLAUDE_RESEARCH_MODEL` | No | `claude-opus-5-5` | Web research in Competition and the Magic Lenses. |
| `AHREFS_API_KEY` | No | none | Adds traffic and search numbers to research. |
| `NEXT_PUBLIC_TEAM_MODE` | No | off | `1` shows team mode in Setup. |

There are no cheap helper calls left (the test plan, verdict and plain-English summary calls were removed), so there is no separate fast-model setting.

## Build plan
1. Step 1 (this file): the method mapped into agent steps, plus questions for Nick.
2. Solo MVP: web app (Next.js + Claude API with structured outputs, Supabase for saved sprints), steps 0 to 18, charts drawn in the app. Run Closish end to end as the first real sprint.
3. Team mode (shared session, anonymous notes, votes, Decider), then Klopko and the other projects.

## Questions for Nick
1. Who runs it first: one person solo (you or me), or a full team with a Decider at the same time? This decides if team mode is in v1.
2. Where should it live: its own small Argo 34 web app, or inside Claude as a project or skill?
3. Should the agent research competitors on the web during the Competition step and the lenses, or only use what the team knows?
4. Stop at the Founding Hypothesis for v1, or include the "tiny loops" test plan after it? (Answered Dec 15: stop at the hypothesis and scorecard; testing is a later Design Sprint.)
5. Which project goes first through it: Closish (as planned), or another one you care about more right now?
