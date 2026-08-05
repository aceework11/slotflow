import {
  CLOSED_WEEKDAYS,
  CLOSE_HOUR,
  OPEN_HOUR,
  SLOT_MINUTES,
  getService,
} from "./services";
import type { Booking, ServiceId, Slot } from "./types";
import { addMinutes, atTime } from "./utils";

export function isOpenOn(day: string): boolean {
  const weekday = new Date(`${day}T12:00:00.000Z`).getUTCDay();
  return !CLOSED_WEEKDAYS.includes(weekday);
}

/** Every 30 minute grid start between open and close, ignoring bookings. */
export function gridStarts(day: string): string[] {
  if (!isOpenOn(day)) return [];
  const starts: string[] = [];
  for (let hour = OPEN_HOUR; hour < CLOSE_HOUR; hour++) {
    for (let minute = 0; minute < 60; minute += SLOT_MINUTES) {
      starts.push(atTime(day, hour, minute));
    }
  }
  return starts;
}

export function overlaps(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return (
    new Date(aStart).getTime() < new Date(bEnd).getTime() &&
    new Date(bStart).getTime() < new Date(aEnd).getTime()
  );
}

/** Cancelled and no-show bookings free their slot back up. */
export function blocksSlot(booking: Booking): boolean {
  return booking.status === "confirmed" || booking.status === "completed";
}

/**
 * Slots for one day and one service. A slot is available when the whole
 * service duration fits before closing, does not collide with a live
 * booking, and has not already passed.
 */
export function slotsForDay(
  day: string,
  serviceId: ServiceId,
  bookings: Booking[],
  now: Date = new Date(),
): Slot[] {
  const service = getService(serviceId);
  const closing = atTime(day, CLOSE_HOUR, 0);
  const live = bookings.filter(blocksSlot);

  return gridStarts(day).map((startsAt) => {
    const endsAt = addMinutes(startsAt, service.duration);

    const fitsBeforeClosing =
      new Date(endsAt).getTime() <= new Date(closing).getTime();
    const inFuture = new Date(startsAt).getTime() > now.getTime();
    const collides = live.some((b) =>
      overlaps(startsAt, endsAt, b.startsAt, b.endsAt),
    );

    return {
      startsAt,
      endsAt,
      available: fitsBeforeClosing && inFuture && !collides,
    };
  });
}

/** The next free slot on or after a day. Used when a booking conflicts. */
export function nextAvailable(
  fromDay: string,
  serviceId: ServiceId,
  bookings: Booking[],
  now: Date = new Date(),
  searchDays = 14,
): Slot | null {
  const start = new Date(`${fromDay}T00:00:00.000Z`);
  for (let i = 0; i < searchDays; i++) {
    const probe = new Date(start);
    probe.setUTCDate(probe.getUTCDate() + i);
    const day = probe.toISOString().slice(0, 10);
    const free = slotsForDay(day, serviceId, bookings, now).find(
      (s) => s.available,
    );
    if (free) return free;
  }
  return null;
}
