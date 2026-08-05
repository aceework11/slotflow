import type {
  Booking,
  BookingStatus,
  NewBooking,
  ServiceId,
} from "./types";
import { getService } from "./services";
import { blocksSlot, overlaps, slotsForDay } from "./availability";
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

/**
 * Thrown when the requested time is not a slot this shop would ever offer:
 * a closed day, off the 30 minute grid, in the past, or overrunning close.
 * Distinct from SlotConflictError because retrying will not help.
 * Surfaced as HTTP 422.
 */
export class UnavailableSlotError extends Error {
  constructor(public readonly startsAt: string) {
    super("That time is not bookable.");
    this.name = "UnavailableSlotError";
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

    // The whole availability rule set is enforced here, not in the route
    // handler and emphatically not in the form. Asking the availability
    // engine whether it would have offered this exact slot covers all of
    // it at once: shop open that day, on the 30 minute grid, not in the
    // past, finishes before closing, and free of any live booking.
    //
    // Checking only for overlap would let a direct POST book 03:00 on a
    // Sunday in 2020. The browser never offers that; a curl does.
    const slot = slotsForDay(
      dayKey(input.startsAt),
      input.serviceId,
      state.bookings,
    ).find((s) => s.startsAt === input.startsAt);

    // No grid position at all: closed day, or off the 30 minute grid.
    if (!slot) throw new UnavailableSlotError(input.startsAt);

    if (!slot.available) {
      // Unavailable for two very different reasons. Only an actual clash
      // with a live booking is a 409 worth retrying elsewhere; in the past
      // or overrunning close is a 422 that retrying will never fix.
      const clash = state.bookings
        .filter(blocksSlot)
        .some((b) => overlaps(input.startsAt, endsAt, b.startsAt, b.endsAt));

      throw clash
        ? new SlotConflictError(input.startsAt)
        : new UnavailableSlotError(input.startsAt);
    }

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
    if (was === status) return booking;

    // Moving back to a live status re-occupies the slot, so it has to pass
    // the same conflict check a new booking would. Without this, cancelling
    // and then un-cancelling lets two live bookings share one slot.
    if (blocksSlot({ ...booking, status }) && !blocksSlot(booking)) {
      const clash = getState()
        .bookings.filter((b) => b.id !== booking.id)
        .filter(blocksSlot)
        .some((b) =>
          overlaps(booking.startsAt, booking.endsAt, b.startsAt, b.endsAt),
        );
      if (clash) throw new SlotConflictError(booking.startsAt);
    }

    const heldBefore = blocksSlot(booking);
    booking.status = status;
    const holdsNow = blocksSlot(booking);

    if (status === "cancelled") {
      eventLog.emit("booking.cancelled", booking, { previousStatus: was });
    }

    // Any transition that stops the booking holding its slot releases it,
    // which includes no_show. A no-show is the case where reselling the
    // slot matters most, so emitting only on cancel missed the real one.
    if (heldBefore && !holdsNow) {
      eventLog.emit("slot.released", booking, {
        previousStatus: was,
        releasedSlot: { startsAt: booking.startsAt, endsAt: booking.endsAt },
      });
    }

    return booking;
  }
}

export const bookings: BookingRepository = new InMemoryBookingRepository();
