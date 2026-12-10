# Click Book agent: Foundation Sprint facilitator

Nick's ask (Teams, Dec 9): "Let's make the agent for the click book with all the exercises. Someone can go through the foundation sprint with the agent as the facilitator, but give flexibility to spend more or less time on something as needed."

Source: `source/Click Book/` (104 page screenshots of *Click* by Jake Knapp and John Zeratsky). The book stays read only. The agent paraphrases the method in its own words and never ships book text.

## The method in 10 lines
1. Two days, a tiny team (max 5) including the Decider, one Facilitator. Can also run solo.
2. Everything uses Note-and-Vote: everyone writes answers alone, all answers go up, silent voting, short debate if needed, then the Decider picks.
3. Day 1 morning, Basics: customer, problem, advantages (one capability, one insight, one motivation), competitors (direct, substitutes, do nothing, plus the one "800-pound gorilla").
4. Day 1 afternoon, Differentiation: score yourself vs competitors on the classic scales (fast, easy, cheap, focused, simple, integrated, automatic, smart), invent custom scales, vote, the Decider picks two.
5. Build a 2x2 differentiation chart from the two strongest scales, where you're alone in the top right and competitors are far away.
6. Write 3-ish practical principles (how to deliver the differentiation, plus safeguards). 2x2 + principles = the Mini Manifesto. End of day 1.
7. Day 2 morning, Approach: list 3 to 7 options (including "what if plan A fails" and other customers), write a one-page summary for each.
8. Magic Lenses: plot every option on 4 charts (customer, pragmatic, growth, money), then 2 to 4 custom charts from the Decider's criteria, then on the day 1 differentiation 2x2.
9. Zoom out, look for the option that keeps winning. The Decider picks a top bet and a backup.
10. Founding Hypothesis, one sentence: if we help [customer] solve [problem] with [approach], they will choose it over [competitors] because our solution is [differentiators]. Then test it with tiny loops (Design Sprints).

## Agent steps (with the book's suggested time, all adjustable)

| # | Step | What the agent does | Output | Default time |
|---|---|---|---|---|
| 0 | Setup | Who is the Decider, solo or team, full 2 days, 1 day (Basics as homework), or one day only | Sprint plan | 5 min |
| 1 | Reset | Explains the rules: get started not perfect, work alone together | none | 10 min |
| 2 | Customer | Note-and-Vote, pushes for plain language over demographics | 1 customer | 15 min |
| 3 | Problem | Note-and-Vote | 1 problem statement | 15 min |
| 4 | Advantages | Note-and-Vote, one each of capability, insight, motivation | 3 advantages | 15 min |
| 5 | Competition | Note-and-Vote; direct, substitutes, do nothing; optional web research | 3 to 5 competitors + the gorilla | 15 min |
| 6 | Basics one-pager | Assembles 2 to 5 | Basics card | 2 min |
| 7 | Classic differentiators | Each person scores us vs each competitor on the 8 scales, "realistic optimism" | Scored sliders | 20 min |
| 8 | Custom differentiators | Generates scales where we win and competitors look bad, then scores them | Custom sliders | 30 min |
| 9 | Pick differentiators | Vote top 6, Decider picks 2 | 2 axes | 5 min |
| 10 | 2x2 chart | Tries axis pairs until we're alone; flags dishonest placements | Differentiation 2x2 | 45 min |
| 11 | Principles | Note-and-Vote on practical principles + safeguards | ~3 principles | 45 min |
| 12 | Mini Manifesto | 2x2 + principles on one page. End of day 1 | Mini Manifesto | 2 min |
| 13 | Options | Note-and-Vote; prompts "if plan A fails", other customers | 3 to 7 approaches | 30 min |
| 14 | Approach summaries | One page each: title, why it's good, how it works (sketch) | Summaries | 30 min |
| 15 | Magic Lenses | Plots options on customer, pragmatic, growth, money charts; labels editable | 4 charts | 45 to 60 min |
| 16 | Custom lenses | Decider's 2 criteria, 2 to 4 custom charts, plus the day 1 2x2 | Custom charts | 40 min |
| 17 | Decide | Shows the pattern, asks for top bet + backup | Bet + backup | 15 min |
| 18 | Founding Hypothesis | Fills the sentence from the earlier picks | Hypothesis | 15 min |
| 19 | Next: tiny loops | Optional: turns the hypothesis into a first test plan | Test plan | optional |

## How it facilitates
- Shows a suggested timebox for every step, but the user can stretch it, cut it, skip ahead or come back. Nothing is locked.
- Asks the questions the method asks and pushes back on vague answers ("users" is not a customer, "better UX" is not a differentiator).
- Solo mode: the agent plays the "team of rivals". It proposes alternative answers for each Note-and-Vote so one person still gets contrasting views, and the user is the Decider.
- Team mode: each person answers alone on their own device, answers show anonymously, everyone votes, the Decider decides.
- Keeps every earlier decision in context, so later steps (lenses, hypothesis) build on them.

## What you get at the end
One Foundation Sprint doc per project: Basics, the differentiation 2x2, principles, Mini Manifesto, approach summaries, the lens charts, top bet and backup, and the Founding Hypothesis. Saved, reopenable, and any step can be redone.

## Build plan
1. Step 1 (this file): the method mapped into agent steps, plus questions for Nick.
2. Solo MVP: web app (Next.js + Claude API with structured outputs, Supabase for saved sprints), steps 0 to 18, charts drawn in the app. Run Closish end to end as the first real sprint.
3. Team mode (shared session, anonymous notes, votes, Decider), then Klopko and the other projects.

## Questions for Nick
1. Who runs it first: one person solo (you or me), or a full team with a Decider at the same time? This decides if team mode is in v1.
2. Where should it live: its own small Argo 34 web app, or inside Claude as a project or skill?
3. Should the agent research competitors on the web during the Competition step and the lenses, or only use what the team knows?
4. Stop at the Founding Hypothesis for v1, or include the "tiny loops" test plan after it?
5. Which project goes first through it: Closish (as planned), or another one you care about more right now?
