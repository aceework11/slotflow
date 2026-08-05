import type {
  Booking,
  BookingStatus,
  NewBooking,
  ServiceId,
} from "./types";
import { getService } from "./services";
import { blocksSlot, overlaps } from "./availability";
import { eventLog } from "./events";
import { getState } from "./store";
import { SEED_REF_COUNT } from "./seed";
import { addMinutes, dayKey } from "./utils";

export interface BookingFilter {
  status?: BookingStatus | "all";
  serviceId?: ServiceId | "all";
  day?: string;
  query?: string;
}

/**
 * The seam. Everything above this line is storage-agnostic.
 *
 * Swapping the in-memory demo for Postgres means writing one more class
 * against this interface and changing the single export at the bottom of
 * this file. No page, route handler, or component changes.
 */
export interface BookingRepository {
  list(filter?: BookingFilter): Promise<Booking[]>;
  get(id: string): Promise<Booking | null>;
  getByRef(ref: string): Promise<Booking | null>;
  forDay(day: string): Promise<Booking[]>;
  create(input: NewBooking): Promise<Booking>;
  setStatus(id: string, status: BookingStatus): Promise<Booking>;
}

/** Thrown when a requested slot is already taken. Surfaced as HTTP 409. */
export class SlotConflictError extends Error {
  constructor(public readonly startsAt: string) {
    super("That slot was taken while you were filling in the form.");
    this.name = "SlotConflictError";
  }
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = "NotFoundError";
  }
}

class InMemoryBookingRepository implements BookingRepository {
  async list(filter: BookingFilter = {}): Promise<Booking[]> {
    const { status = "all", serviceId = "all", day, query } = filter;
    const needle = query?.trim().toLowerCase();

    return getState()
      .bookings.filter((b) => {
        if (status !== "all" && b.status !== status) return false;
        if (serviceId !== "all" && b.serviceId !== serviceId) return false;
        if (day && dayKey(b.startsAt) !== day) return false;
        if (needle) {
          const haystack =
            `${b.customerName} ${b.customerEmail} ${b.ref}`.toLowerCase();
          if (!haystack.includes(needle)) return false;
        }
        return true;
      })
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }

  async get(id: string): Promise<Booking | null> {
    return getState().bookings.find((b) => b.id === id) ?? null;
  }

  async getByRef(ref: string): Promise<Booking | null> {
    const target = ref.toUpperCase();
    return getState().bookings.find((b) => b.ref === target) ?? null;
  }

  async forDay(day: string): Promise<Booking[]> {
    return this.list({ day });
  }

  async create(input: NewBooking): Promise<Booking> {
    const state = getState();
    const service = getService(input.serviceId);
    const endsAt = addMinutes(input.startsAt, service.duration);

    // Conflict check happens here, not in the route handler, so every
    // caller gets it. Two people submitting the same slot cannot both win.
    const clash = state.bookings
      .filter(blocksSlot)
      .some((b) => overlaps(input.startsAt, endsAt, b.startsAt, b.endsAt));

    if (clash) throw new SlotConflictError(input.startsAt);

    state.sequence += 1;
    const booking: Booking = {
      id: `bk_${Date.now()}_${state.sequence}`,
      ref: `NG-${String(1040 + SEED_REF_COUNT + state.sequence).padStart(4, "0")}`,
      serviceId: input.serviceId,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      notes: input.notes,
      urgency: input.urgency,
      startsAt: input.startsAt,
      endsAt,
      status: "confirmed",
      createdAt: new Date().toISOString(),
      intakeSummary: input.intakeSummary,
    };

    state.bookings.push(booking);

    // One booking fans out into three automation events. This is the
    // pattern the n8n blueprints pick up on the other side.
    eventLog.emit("booking.created", booking, {
      source: input.intakeSummary ? "ai_intake" : "booking_form",
    });
    eventLog.emit("document.generated", booking, {
      documents: [
        { kind: "confirmation", url: `/documents/${booking.ref}` },
        { kind: "invoice", url: `/documents/${booking.ref}?view=invoice` },
      ],
      totalCents: service.priceCents,
    });
    eventLog.emit("reminder.queued", booking, {
      channel: "email",
      sendAt: addMinutes(booking.startsAt, -24 * 60),
      template: "appointment_reminder_t24",
    });

    return booking;
  }

  async setStatus(id: string, status: BookingStatus): Promise<Booking> {
    const booking = getState().bookings.find((b) => b.id === id);
    if (!booking) throw new NotFoundError("Booking");

    const was = booking.status;
    booking.status = status;

    if (status === "cancelled" && was !== "cancelled") {
      eventLog.emit("booking.cancelled", booking, { previousStatus: was });
      // Cancelling frees the slot, so downstream automation can offer it
      // to the waitlist. Blueprint 01 consumes exactly this event.
      eventLog.emit("slot.released", booking, {
        releasedSlot: { startsAt: booking.startsAt, endsAt: booking.endsAt },
      });
    }

    return booking;
  }
}

export const bookings: BookingRepository = new InMemoryBookingRepository();
