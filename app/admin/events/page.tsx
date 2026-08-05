import { Radio } from "lucide-react";

import { SiteHeader, SiteFooter, Page } from "@/components/shell";
import { Badge, Card } from "@/components/ui";
import { EmptyState } from "@/components/states";
import { eventLog, EVENT_LABEL } from "@/lib/events";
import { formatStamp } from "@/lib/utils";
import type { EventStatus } from "@/lib/types";

export const metadata = {
  title: "Automation events · SlotFlow",
};

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<EventStatus, "accent" | "success" | "danger"> = {
  delivered: "success",
  queued: "accent",
  failed: "danger",
};

export default function EventsPage() {
  const events = eventLog.list(50);
  const target = process.env.WEBHOOK_URL;

  return (
    <>
      <SiteHeader />
      <Page
        title="Automation events"
        lede="Every state change emits the exact JSON an outbound webhook would POST. This is where the app hands off to n8n."
      >
        <div className="flex flex-col gap-4">
          <Card className="flex flex-wrap items-center gap-x-3 gap-y-2 border-accent/30 bg-accent-soft py-3">
            <Radio className="size-4 shrink-0 text-accent-line" aria-hidden />
            <p className="text-sm text-text">
              {target
                ? "WEBHOOK_URL is set. Each event is POSTed once, and the badge shows the real result: delivered on a 2xx, failed on anything else."
                : "No WEBHOOK_URL is set, so events stay queued. Nothing here claims a delivery that did not happen."}
            </p>
            {/* The configured value is never rendered. This page has no auth,
                and an n8n production webhook URL is bearer-grade: possession
                is invocation. */}
            <code className="ml-auto font-mono text-xs text-muted">
              POST $WEBHOOK_URL
            </code>
          </Card>

          {events.length === 0 ? (
            <EmptyState
              icon={<Radio className="size-5" aria-hidden />}
              title="No events yet"
              body="Book an appointment and three events land here straight away: the booking itself, the generated documents, and the queued reminder."
            />
          ) : (
            <ol className="flex flex-col gap-3">
              {events.map((event) => (
                <li key={event.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <code className="font-mono text-sm text-accent-line">
                        {event.type}
                      </code>
                      <span className="text-sm text-muted">
                        {EVENT_LABEL[event.type]}
                      </span>
                      <span className="tnum ml-auto font-mono text-xs text-subtle">
                        {formatStamp(event.at)}
                      </span>
                      <Badge tone={STATUS_TONE[event.status]}>{event.status}</Badge>
                    </div>

                    <details className="mt-3">
                      <summary className="cursor-pointer text-xs text-subtle transition-colors duration-150 hover:text-text">
                        Webhook body for {event.bookingRef}
                      </summary>
                      <pre className="mt-2 overflow-x-auto rounded-md border border-line bg-raised p-3 font-mono text-xs leading-relaxed text-muted">
                        {JSON.stringify(event.payload, null, 2)}
                      </pre>
                    </details>
                  </Card>
                </li>
              ))}
            </ol>
          )}
        </div>
      </Page>
      <SiteFooter />
    </>
  );
}
