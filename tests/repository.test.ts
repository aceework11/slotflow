import { beforeEach, describe, expect, it } from "vitest";

import {
  bookings,
  SlotConflictError,
  NotFoundError,
  UnavailableSlotError,
} from "@/lib/repository";
import { eventLog } from "@/lib/events";
import { resetState } from "@/lib/store";
import { isOpenOn } from "@/lib/availability";
import { relativeDay } from "@/lib/utils";
import type { NewBooking } from "@/lib/types";

/**
 * Far enough ahead that seed data never collides, and forced onto a day the
 * shop is actually open. Picking a fixed offset lands on a Sunday one week
 * in seven, which would fail for the right reason at the wrong time.
 */
const DAY = (() => {
  for (let offset = 9; offset < 20; offset += 1) {
    const day = relativeDay(offset);
    if (isOpenOn(day)) return day;
  }
  throw new Error("No open day found in the next 20 days");
})();

function input(over: Partial<NewBooking> = {}): NewBooking {
  return {
    serviceId: "diagnostic",
    customerName: "Ada Okafor",
    customerEmail: "ada@example.com",
    customerPhone: "+44 7700 900123",
    notes: "Oven is not heating.",
    urgency: "normal",
    startsAt: `${DAY}T11:00:00.000Z`,
    ...over,
  };
}

beforeEach(() => resetState());

describe("create", () => {
  it("assigns a reference and confirms the booking", async () => {
    const booking = await bookings.create(input());
    expect(booking.status).toBe("confirmed");
    expect(booking.ref).toMatch(/^NG-\d{4}$/);
    expect(booking.endsAt).toBe(`${DAY}T11:45:00.000Z`); // 45 minute diagnostic
  });

  it("rejects a second booking in the same slot", async () => {
    await bookings.create(input());
    await expect(bookings.create(input())).rejects.toBeInstanceOf(SlotConflictError);
  });

  it("rejects an overlapping booking that starts partway through", async () => {
    await bookings.create(input({ serviceId: "repair" })); // 90 minutes
    await expect(
      bookings.create(input({ startsAt: `${DAY}T12:00:00.000Z` })),
    ).rejects.toBeInstanceOf(SlotConflictError);
  });

  it("allows the next grid slot after a booking ends", async () => {
    await bookings.create(input()); // 11:00 to 11:45
    const next = await bookings.create(input({ startsAt: `${DAY}T12:00:00.000Z` }));
    expect(next.status).toBe("confirmed");
  });

  // The availability rules must hold against a direct API call, not only
  // against the grid the browser paints. Each of these was accepted before
  // create() started asking the availability engine.
  it("rejects a time outside shop hours", async () => {
    await expect(
      bookings.create(input({ startsAt: `${DAY}T03:00:00.000Z` })),
    ).rejects.toBeInstanceOf(UnavailableSlotError);
  });

  it("rejects a date in the past", async () => {
    await expect(
      bookings.create(input({ startsAt: "2020-01-01T09:00:00.000Z" })),
    ).rejects.toBeInstanceOf(UnavailableSlotError);
  });

  it("rejects a day the shop is closed", async () => {
    const sunday = (() => {
      for (let offset = 1; offset < 10; offset += 1) {
        const day = relativeDay(offset);
        if (!isOpenOn(day)) return day;
      }
      throw new Error("No closed day found");
    })();

    await expect(
      bookings.create(input({ startsAt: `${sunday}T10:00:00.000Z` })),
    ).rejects.toBeInstanceOf(UnavailableSlotError);
  });

  it("rejects a booking that would overrun closing", async () => {
    await expect(
      bookings.create(
        input({ serviceId: "installation", startsAt: `${DAY}T16:30:00.000Z` }),
      ),
    ).rejects.toBeInstanceOf(UnavailableSlotError);
  });

  it("rejects a start time off the 30 minute grid", async () => {
    await expect(
      bookings.create(input({ startsAt: `${DAY}T09:07:00.000Z` })),
    ).rejects.toBeInstanceOf(UnavailableSlotError);
  });

  it("emits three automation events per booking", async () => {
    const booking = await bookings.create(input());
    const types = eventLog
      .list()
      .filter((e) => e.bookingRef === booking.ref)
      .map((e) => e.type);

    expect(types).toContain("booking.created");
    expect(types).toContain("document.generated");
    expect(types).toContain("reminder.queued");
  });

  it("puts a postable webhook body on the created event", async () => {
    const booking = await bookings.create(input());
    const event = eventLog.list().find((e) => e.type === "booking.created")!;
    const payload = event.payload as {
      event: string;
      booking: { ref: string; customer: { email: string } };
    };

    expect(payload.event).toBe("booking.created");
    expect(payload.booking.ref).toBe(booking.ref);
    expect(payload.booking.customer.email).toBe("ada@example.com");
  });
});

describe("setStatus", () => {
  it("frees the slot when a booking is cancelled", async () => {
    const booking = await bookings.create(input());
    await bookings.setStatus(booking.id, "cancelled");

    // The same slot is now bookable again.
    const replacement = await bookings.create(input({ customerName: "Sam Reyes" }));
    expect(replacement.status).toBe("confirmed");
  });

  it("emits a slot.released event on cancellation", async () => {
    const booking = await bookings.create(input());
    await bookings.setStatus(booking.id, "cancelled");

    const types = eventLog.list().map((e) => e.type);
    expect(types).toContain("booking.cancelled");
    expect(types).toContain("slot.released");
  });

  it("does not re-emit when cancelling twice", async () => {
    const booking = await bookings.create(input());
    await bookings.setStatus(booking.id, "cancelled");
    await bookings.setStatus(booking.id, "cancelled");

    const released = eventLog.list().filter((e) => e.type === "slot.released");
    expect(released).toHaveLength(1);
  });

  it("throws for an unknown id", async () => {
    await expect(bookings.setStatus("bk_missing", "completed")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("releases the slot on a no show, not only on a cancel", async () => {
    const booking = await bookings.create(input());
    await bookings.setStatus(booking.id, "no_show");

    // A no-show is the case where reselling the slot matters most, so it
    // has to emit the same release event a cancellation does.
    const released = eventLog.list().filter((e) => e.type === "slot.released");
    expect(released).toHaveLength(1);

    const replacement = await bookings.create(input({ customerName: "Sam Reyes" }));
    expect(replacement.status).toBe("confirmed");
  });

  it("refuses to un-cancel a booking whose slot was taken", async () => {
    const first = await bookings.create(input({ customerName: "First" }));
    await bookings.setStatus(first.id, "cancelled");
    await bookings.create(input({ customerName: "Second" }));

    // Reinstating would put two live bookings on one slot.
    await expect(
      bookings.setStatus(first.id, "confirmed"),
    ).rejects.toBeInstanceOf(SlotConflictError);
  });
});

describe("list", () => {
  it("filters by status, service, and free text together", async () => {
    await bookings.create(input({ customerName: "Ada Okafor" }));

    const byName = await bookings.list({ query: "ada" });
    expect(byName).toHaveLength(1);

    const wrongService = await bookings.list({
      query: "ada",
      serviceId: "installation",
    });
    expect(wrongService).toHaveLength(0);
  });

  it("looks a booking up by reference, case insensitively", async () => {
    const booking = await bookings.create(input());
    const found = await bookings.getByRef(booking.ref.toLowerCase());
    expect(found?.id).toBe(booking.id);
  });

  it("returns bookings in chronological order", async () => {
    await bookings.create(input({ startsAt: `${DAY}T14:00:00.000Z` }));
    await bookings.create(input({ startsAt: `${DAY}T09:00:00.000Z` }));

    const day = await bookings.forDay(DAY);
    const times = day.map((b) => b.startsAt);
    expect(times).toEqual([...times].sort());
  });
});
