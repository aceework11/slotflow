"use client";

import * as React from "react";
import { MessageSquareText, Sparkles, WandSparkles } from "lucide-react";

import { Badge, Button, Card, Field, Textarea } from "@/components/ui";
import { ErrorState, Skeleton } from "@/components/states";
import { BookingFlow } from "@/components/booking-flow";
import { getService, INTAKE_REVIEW_THRESHOLD } from "@/lib/services";
import type { IntakeResult } from "@/lib/types";

const EXAMPLES = [
  "My washing machine leaks water all over the floor near the end of a cycle. Mornings are better for me.",
  "Fridge is warm on the top shelf but the freezer is fine. Food is starting to spoil, so fairly urgent.",
  "We bought a new dishwasher and need it plumbed in. The old one has to go too.",
];

type State =
  | { status: "idle" }
  | { status: "working" }
  | { status: "done"; result: IntakeResult }
  | { status: "error"; message: string };

export function IntakePanel() {
  const [message, setMessage] = React.useState("");
  const [state, setState] = React.useState<State>({ status: "idle" });
  const [handedOff, setHandedOff] = React.useState(false);
  const [today] = React.useState(() => new Date().toISOString().slice(0, 10));

  async function run(text: string) {
    setState({ status: "working" });
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        signal: AbortSignal.timeout(30_000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();

      if (!res.ok) {
        setState({
          status: "error",
          message:
            data.fields?.message ??
            data.error ??
            "We could not read that. Try describing the fault in a sentence or two.",
        });
        return;
      }

      setState({ status: "done", result: data.result });
    } catch {
      setState({
        status: "error",
        message:
          "We could not reach the intake service. Check your connection and try again.",
      });
    }
  }

  if (handedOff && state.status === "done") {
    const r = state.result;
    return (
      <div className="flex flex-col gap-4">
        <Card className="flex flex-wrap items-center gap-3 border-accent/30 bg-accent-soft">
          <Sparkles className="size-4 shrink-0 text-accent-line" aria-hidden />
          <p className="text-sm text-text">
            Prefilled from your description. Change anything that is not right.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="ml-auto"
            onClick={() => setHandedOff(false)}
          >
            Back to intake
          </Button>
        </Card>
        <BookingFlow
          today={today}
          prefill={{
            serviceId: r.suggestedServiceId,
            urgency: r.urgency,
            notes: message,
            intakeSummary: r.summary,
          }}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="text-sm font-medium text-text">Describe the problem</h2>
          <p className="mt-1 text-sm text-muted">
            Plain language is fine. The agent works out which service you need.
          </p>
        </div>

        <Field label="Your message" htmlFor="intake">
          <Textarea
            id="intake"
            rows={6}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </Field>

        <div className="flex flex-col gap-2">
          <p className="text-xs text-subtle">Or start from an example</p>
          <div className="flex flex-col gap-1.5">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setMessage(example);
                  setState({ status: "idle" });
                }}
                className="rounded-md border border-line bg-raised px-3 py-2 text-left text-xs leading-relaxed text-muted transition-colors duration-150 hover:border-line-strong hover:text-text"
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={() => run(message)}
          pending={state.status === "working"}
          disabled={message.trim().length < 10}
        >
          <WandSparkles className="size-4" aria-hidden />
          {state.status === "working" ? "Reading" : "Read my message"}
        </Button>
      </Card>

      <div>
        {state.status === "idle" && (
          <Card className="flex h-full flex-col items-center justify-center gap-3 border-dashed py-12 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-raised text-subtle">
              <MessageSquareText className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-medium text-text">Nothing read yet</p>
              <p className="mx-auto mt-1 max-w-xs text-sm text-muted">
                Write a message on the left, or tap an example, and the extracted
                fields appear here.
              </p>
            </div>
          </Card>
        )}

        {state.status === "working" && (
          <Card className="flex flex-col gap-3" aria-busy="true">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-16" />
          </Card>
        )}

        {state.status === "error" && (
          <ErrorState
            title="Could not read that"
            body={state.message}
            onRetry={() => run(message)}
          />
        )}

        {state.status === "done" && (
          <IntakeResultCard
            result={state.result}
            onUse={() => setHandedOff(true)}
          />
        )}
      </div>
    </div>
  );
}

function IntakeResultCard({
  result,
  onUse,
}: {
  result: IntakeResult;
  onUse: () => void;
}) {
  const service = getService(result.suggestedServiceId);
  const lowConfidence = result.confidence < INTAKE_REVIEW_THRESHOLD;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-medium text-text">What we understood</h2>
        <Badge
          tone={result.source === "claude" ? "accent" : "neutral"}
          className="ml-auto"
        >
          {result.source === "claude" ? "Claude" : "Offline rules"}
        </Badge>
      </div>

      <dl className="grid gap-2">
        <ResultRow label="Issue" value={result.issue} />
        <ResultRow label="Urgency" value={result.urgency} />
        <ResultRow
          label="Time preference"
          value={result.timePreference === "any" ? "no preference" : result.timePreference}
        />
        <ResultRow label="Matched service" value={service.name} />
        <ResultRow
          label="Confidence"
          value={`${Math.round(result.confidence * 100)}%`}
        />
      </dl>

      <div className="rounded-md border border-line bg-raised p-3">
        <p className="text-xs font-medium uppercase tracking-wide text-subtle">
          Technician note
        </p>
        <p className="mt-1 text-sm leading-relaxed text-muted">{result.summary}</p>
      </div>

      {lowConfidence && (
        <p className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-text">
          Low confidence. Check the matched service before booking, or add more
          detail and read it again.
        </p>
      )}

      <Button onClick={onUse}>Use this and pick a time</Button>
    </Card>
  );
}

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2 first:border-t-0 first:pt-0">
      <dt className="text-xs text-subtle">{label}</dt>
      <dd className="max-w-[60%] text-right text-sm text-text">{value}</dd>
    </div>
  );
}
