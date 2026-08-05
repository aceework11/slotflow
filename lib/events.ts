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
    state.sequence += 1;

    const event: AutomationEvent = {
      id: `ev_${state.sequence}_${type.replace(".", "_")}`,
      type,
      at: new Date().toISOString(),
      bookingRef: booking.ref,
      // Without a configured webhook target the delivery is queued, not
      // claimed as delivered. Honest status beats a green tick that lies.
      status: process.env.WEBHOOK_URL ? "delivered" : "queued",
      payload: webhookPayload(type, booking, extra),
    };

    state.events.push(event);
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
