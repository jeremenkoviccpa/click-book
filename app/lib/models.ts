// Which Claude model does what. Set these in the environment (Vercel project settings, or
// app/.env locally); the defaults below apply when a variable is empty.

/** The facilitator: rival answers, pushback and custom scales. */
export const COACH_MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

/** Web research in the Competition step and the Magic Lenses. */
export const RESEARCH_MODEL = process.env.CLAUDE_RESEARCH_MODEL || "claude-opus-5-5";
