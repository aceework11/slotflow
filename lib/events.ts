import type { AutomationEvent, Booking, EventType } from "./types";
import { getService } from "./services";
import { getState } from "./store";

/**
 * Every state change emits an event carrying the exact JSON body an
 * outbound webhook would POST. This is the seam where SlotFlow hands off
 * to n8n: point WEBHOOK_URL at an n8n Webhook node and these payloads are
 * what arrives. The admin event log renders them verbatim so the handoff
 * is visible rather than described.
 */
export interface EventLog {
  list(limit?: number): AutomationEvent[];
  emit(
    type: EventType,
    booking: Booking,
    extra?: Record<string, unknown>,
  ): AutomationEvent;
}

export function webhookPayload(
  type: EventType,
  booking: Booking,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const service = getService(booking.serviceId);
  return {
    event: type,
    sentAt: new Date().toISOString(),
    booking: {
      ref: booking.ref,
      status: booking.status,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      urgency: booking.urgency,
      service: { id: service.id, name: service.name, duration: service.duration },
      customer: {
        name: booking.customerName,
        email: booking.customerEmail,
        phone: booking.customerPhone,
      },
    },
    ...extra,
  };
}

const DELIVERY_TIMEOUT_MS = 5_000;

/**
 * Fire and forget, deliberately. The customer's booking must not fail
 * because a downstream automation endpoint is slow, so delivery runs
 * outside the request path and writes its real outcome back to the event
 * when it settles.
 *
 * The status starts at "queued" and only becomes "delivered" if a 2xx
 * actually came back. Nothing here reports success it did not observe.
 */
async function deliver(event: AutomationEvent, target: string): Promise<void> {
  try {
    const res = await fetch(target, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        // Lets the receiver drop a replay without inspecting the body.
        "idempotency-key": event.id,
      },
      body: JSON.stringify(event.payload),
      signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
    });
    event.status = res.ok ? "delivered" : "failed";
  } catch {
    // Timeout, DNS failure, connection refused. All the same outcome here.
    event.status = "failed";
  }
}

class InMemoryEventLog implements EventLog {
  list(limit = 50): AutomationEvent[] {
    return getState()
      .events.slice()
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, limit);
  }

  emit(
    type: EventType,
    booking: Booking,
    extra: Record<string, unknown> = {},
  ): AutomationEvent {
    const state = getState();
    state.eventSequence += 1;

    const event: AutomationEvent = {
      id: `ev_${state.eventSequence}_${type.replace(".", "_")}`,
      type,
      at: new Date().toISOString(),
      bookingRef: booking.ref,
      status: "queued",
      payload: webhookPayload(type, booking, extra),
    };

    state.events.push(event);

    const target = process.env.WEBHOOK_URL;
    if (target) {
      void deliver(event, target);
    }

    return event;
  }
}

export const eventLog: EventLog = new InMemoryEventLog();

export const EVENT_LABEL: Record<EventType, string> = {
  "booking.created": "Booking created",
  "booking.cancelled": "Booking cancelled",
  "document.generated": "Document generated",
  "reminder.queued": "Reminder queued",
  "slot.released": "Slot released",
};
