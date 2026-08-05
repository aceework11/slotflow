import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

import type { IntakeResult, ServiceId, Urgency } from "./types";
import { SERVICES } from "./services";

/**
 * The AI intake agent.
 *
 * Two implementations behind one function. When ANTHROPIC_API_KEY is set the
 * extraction runs on Claude with a schema-constrained response. When it is
 * absent, or the call fails for any reason, a deterministic rule extractor
 * runs instead and the UI labels the result as offline mode.
 *
 * That fallback is the point, not a shortcut: the public demo has to work for
 * someone who clones the repo with no key and no billing account, while the
 * real integration stays visible in the code.
 */

const MODEL = "claude-opus-5";

const IntakeSchema = z.object({
  issue: z
    .string()
    .describe("The customer's problem in one short clause, lowercase."),
  urgency: z
    .enum(["low", "normal", "high"])
    .describe("high when something is leaking, unsafe, or spoiling food."),
  timePreference: z
    .enum(["morning", "afternoon", "any"])
    .describe("Any stated preference for time of day."),
  suggestedServiceId: z
    .enum(["diagnostic", "repair", "installation", "maintenance"])
    .describe("The best matching service from the catalogue."),
  summary: z
    .string()
    .describe(
      "Two sentences a technician would read before the visit. State the likely fault area, not a guaranteed diagnosis.",
    ),
  confidence: z
    .number()
    .describe("0 to 1. How clearly the message maps to a single service."),
});

const SYSTEM_PROMPT = `You triage inbound appointment requests for an appliance repair shop.

Read the customer's message and extract the structured fields. The service catalogue is:

${SERVICES.map((s) => `- ${s.id}: ${s.name} (${s.duration} min). ${s.summary}`).join("\n")}

Rules:
- Pick installation only when the customer is adding or replacing an appliance.
- Pick diagnostic when the fault is unclear and needs inspecting before a quote.
- Pick repair when the fault is described specifically enough to work on.
- Pick maintenance for servicing, cleaning, or preventative work with no fault.
- Set confidence below 0.6 when the message is vague, mentions several unrelated
  problems, or could reasonably map to more than one service.
- Never invent details the customer did not give.`;

export async function extractIntake(message: string): Promise<IntakeResult> {
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Message is empty");

  if (!process.env.ANTHROPIC_API_KEY) {
    return extractWithRules(trimmed);
  }

  try {
    // The SDK defaults to a 600 second timeout with 2 retries, which would
    // hold a route handler open for up to half an hour. A customer waiting
    // on an intake form needs an answer or a fallback in seconds, and the
    // rule extractor is always standing by.
    const client = new Anthropic({ timeout: 15_000, maxRetries: 1 });

    const response = await client.messages.parse({
      model: MODEL,
      // Thinking is on by default on Opus 5 and max_tokens caps thinking plus
      // response together, so this is sized well above the JSON itself.
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      output_config: {
        effort: "low",
        format: zodOutputFormat(IntakeSchema),
      },
      messages: [{ role: "user", content: trimmed }],
    });

    // A safety refusal returns HTTP 200 with no usable content. Checked before
    // reading the parsed output rather than after.
    if (response.stop_reason === "refusal") {
      return extractWithRules(trimmed);
    }

    const parsed = response.parsed_output;
    if (!parsed) return extractWithRules(trimmed);

    return {
      ...parsed,
      confidence: clamp(parsed.confidence),
      source: "claude",
    };
  } catch {
    // Network error, bad key, rate limit, schema mismatch. The customer should
    // never see a booking flow break because the model was unavailable.
    return extractWithRules(trimmed);
  }
}

/* ------------------------------------------------------------------ */
/* Deterministic fallback                                              */
/* ------------------------------------------------------------------ */

interface Rule {
  serviceId: ServiceId;
  weight: number;
  terms: string[];
}

/**
 * Weighted keyword scoring against a threshold. Each matched term adds its
 * rule weight to that service; the highest total wins, and the margin between
 * first and second place becomes the confidence score.
 */
/**
 * Terms are base forms. Matching is word-bounded with a small suffix group,
 * so "leak" covers leaks, leaking, and leaked from one entry.
 *
 * Two rules matter when editing these lists:
 *  1. No two terms in the same rule may match the same text, or that text
 *     scores twice and the confidence becomes a spelling accident.
 *  2. Never rely on bare substring containment. "sometime" inside
 *     "sometimes" once classified a warm fridge as no-rush.
 */
const SUFFIX = "(?:s|es|ing|ed)?";

function hasTerm(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}${SUFFIX}\\b`).test(text);
}

const RULES: Rule[] = [
  {
    serviceId: "installation",
    weight: 3,
    terms: ["install", "plumb", "hook up", "hooked up", "bought a new", "new machine", "deliver", "fit a new", "old one has to go", "take the old", "replace the old", "swap the old"],
  },
  {
    serviceId: "maintenance",
    weight: 3,
    terms: ["service", "maintenance", "tune up", "clean", "descale", "annual", "yearly", "check up"],
  },
  {
    serviceId: "repair",
    weight: 2,
    terms: ["leak", "broken", "not draining", "won't drain", "wont drain", "not spinning", "noise", "bang", "burn", "smell", "crack", "torn", "seal", "will not latch", "stuck"],
  },
  {
    serviceId: "diagnostic",
    weight: 2,
    terms: ["not sure", "unsure", "no idea", "sometimes", "intermittent", "error code", "keep", "strange", "weird", "cuts out", "why"],
  },
];

const HIGH_URGENCY = ["urgent", "asap", "emergency", "flood", "water everywhere", "spoil", "smoke", "burning", "spark", "today"];
// "sometime" is deliberately absent: it matches inside "sometimes", which is
// a diagnostic signal about intermittency, not a statement about urgency.
const LOW_URGENCY = ["whenever", "no rush", "no hurry", "next month", "not urgent"];

export function extractWithRules(message: string): IntakeResult {
  const text = message.toLowerCase();

  const scores = new Map<ServiceId, number>();
  for (const rule of RULES) {
    for (const term of rule.terms) {
      if (hasTerm(text, term)) {
        scores.set(rule.serviceId, (scores.get(rule.serviceId) ?? 0) + rule.weight);
      }
    }
  }

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  const runnerUp = ranked[1];

  // No keyword matched at all, so a diagnostic visit is the honest default.
  const suggestedServiceId: ServiceId = top ? top[0] : "diagnostic";

  const confidence = top
    ? clamp(0.45 + (top[1] - (runnerUp?.[1] ?? 0)) * 0.12)
    : 0.3;

  const urgency: Urgency = HIGH_URGENCY.some((t) => hasTerm(text, t))
    ? "high"
    : LOW_URGENCY.some((t) => hasTerm(text, t))
      ? "low"
      : "normal";

  // "am" and "pm" only count attached to a clock time. A bare "am" matches
  // "I am not sure", which is not a time preference.
  const timePreference = /\b(mornings?|before noon|first thing|early)\b|\b\d{1,2}\s?am\b/.test(
    text,
  )
    ? "morning"
    : /\b(afternoons?|after lunch|evenings?|later in the day)\b|\b\d{1,2}\s?pm\b/.test(
          text,
        )
      ? "afternoon"
      : "any";

  const issue = firstClause(message);

  return {
    issue,
    urgency,
    timePreference,
    suggestedServiceId,
    summary: `Matched to ${suggestedServiceId} from the description. Offline mode, so this was read by keyword rules rather than a model. A technician should confirm the fault on arrival.`,
    confidence,
    source: "rules",
  };
}

function firstClause(message: string): string {
  // A message opening with punctuation splits to an empty first clause, so
  // fall through to the first clause that actually has words in it.
  const clause =
    message
      .split(/[.,;\n]/)
      .map((part) => part.trim())
      .find((part) => part.length > 0) ?? message.trim();

  const short = clause.length > 90 ? `${clause.slice(0, 87).trimEnd()}...` : clause;
  return short.charAt(0).toLowerCase() + short.slice(1);
}

function clamp(value: number): number {
  if (!Number.isFinite(value)) return 0.3;
  return Math.min(1, Math.max(0, Number(value.toFixed(2))));
}
