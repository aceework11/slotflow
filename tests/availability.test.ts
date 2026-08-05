import { describe, expect, it } from "vitest";

import {
  gridStarts,
  isOpenOn,
  nextAvailable,
  overlaps,
  slotsForDay,
} from "@/lib/availability";
import type { Booking } from "@/lib/types";
import { addMinutes, atTime } from "@/lib/utils";

/** A Thursday, so the shop is open. */
const DAY = "2026-09-03";
/** A Sunday. */
const CLOSED_DAY = "2026-09-06";
/** Well before the day under test, so nothing is filtered as past. */
const NOW = new Date("2026-09-01T08:00:00.000Z");

function booking(start: string, minutes: number, over: Partial<Booking> = {}): Booking {
  return {
    id: `bk_${start}`,
    ref: "NG-9999",
    serviceId: "repair",
    customerName: "Test Customer",
    customerEmail: "test@example.com",
    customerPhone: "+44 7700 900000",
    notes: "",
    urgency: "normal",
    startsAt: start,
    endsAt: addMinutes(start, minutes),
    status: "confirmed",
    createdAt: start,
    ...over,
  };
}

describe("shop hours", () => {
  it("is closed on Sunday", () => {
    expect(isOpenOn(CLOSED_DAY)).toBe(false);
    expect(gridStarts(CLOSED_DAY)).toHaveLength(0);
  });

  it("runs a 30 minute grid from 09:00 to 17:00", () => {
    const starts = gridStarts(DAY);
    expect(starts).toHaveLength(16);
    expect(starts[0]).toBe(atTime(DAY, 9, 0));
    expect(starts.at(-1)).toBe(atTime(DAY, 16, 30));
  });
});

describe("overlaps", () => {
  it("treats touching intervals as free", () => {
    const a = atTime(DAY, 9, 0);
    const b = atTime(DAY, 10, 0);
    // 09:00-10:00 and 10:00-11:00 share only the boundary instant.
    expect(overlaps(a, b, b, atTime(DAY, 11, 0))).toBe(false);
  });

  it("detects a partial collision", () => {
    expect(
      overlaps(
        atTime(DAY, 9, 0),
        atTime(DAY, 10, 0),
        atTime(DAY, 9, 30),
        atTime(DAY, 10, 30),
      ),
    ).toBe(true);
  });
});

describe("slotsForDay", () => {
  it("blocks every grid slot a booking covers", () => {
    const existing = [booking(atTime(DAY, 10, 0), 90)];
    const slots = slotsForDay(DAY, "diagnostic", existing, NOW);

    const taken = slots.filter((s) => !s.available).map((s) => s.startsAt);
    // A 45 minute diagnostic cannot start at 09:30 either, because it would
    // run into the 10:00 booking.
    expect(taken).toContain(atTime(DAY, 9, 30));
    expect(taken).toContain(atTime(DAY, 10, 0));
    expect(taken).toContain(atTime(DAY, 11, 0));
    expect(slots.find((s) => s.startsAt === atTime(DAY, 11, 30))?.available).toBe(true);
  });

  it("refuses a slot that would run past closing", () => {
    const slots = slotsForDay(DAY, "installation", [], NOW); // 120 minutes
    // 15:00 finishes exactly at the 17:00 close; 15:30 would overrun it.
    expect(slots.find((s) => s.startsAt === atTime(DAY, 15, 0))?.available).toBe(true);
    expect(slots.find((s) => s.startsAt === atTime(DAY, 15, 30))?.available).toBe(false);
  });

  it("frees the slot again once a booking is cancelled", () => {
    const start = atTime(DAY, 13, 0);
    const live = slotsForDay(DAY, "repair", [booking(start, 90)], NOW);
    expect(live.find((s) => s.startsAt === start)?.available).toBe(false);

    const cancelled = slotsForDay(
      DAY,
      "repair",
      [booking(start, 90, { status: "cancelled" })],
      NOW,
    );
    expect(cancelled.find((s) => s.startsAt === start)?.available).toBe(true);
  });

  it("hides slots that have already passed", () => {
    const midday = new Date(`${DAY}T12:00:00.000Z`);
    const slots = slotsForDay(DAY, "diagnostic", [], midday);
    expect(slots.find((s) => s.startsAt === atTime(DAY, 9, 0))?.available).toBe(false);
    expect(slots.find((s) => s.startsAt === atTime(DAY, 14, 0))?.available).toBe(true);
  });
});

describe("nextAvailable", () => {
  it("rolls forward over a fully booked day", () => {
    const full = gridStarts(DAY).map((start) => booking(start, 30));
    const found = nextAvailable(DAY, "diagnostic", full, NOW);
    expect(found).not.toBeNull();
    expect(found!.startsAt.slice(0, 10)).not.toBe(DAY);
  });

  it("skips Sunday when searching from Saturday", () => {
    const found = nextAvailable("2026-09-05", "diagnostic", [], NOW);
    expect(found!.startsAt.slice(0, 10)).not.toBe(CLOSED_DAY);
  });
});
