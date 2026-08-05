import { NextResponse } from "next/server";

import { bookings, SlotConflictError } from "@/lib/repository";
import { nextAvailable } from "@/lib/availability";
import { newBookingSchema, fieldErrors } from "@/lib/schema";
import { dayKey } from "@/lib/utils";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON body." }, { status: 400 });
  }

  const parsed = newBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some details need fixing.", fields: fieldErrors(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const booking = await bookings.create(parsed.data);
    return NextResponse.json({ booking }, { status: 201 });
  } catch (error) {
    if (error instanceof SlotConflictError) {
      // Offer the next free slot rather than sending the customer back to an
      // empty grid to work it out themselves.
      const all = await bookings.list();
      const alternative = nextAvailable(
        dayKey(error.startsAt),
        parsed.data.serviceId,
        all,
      );
      return NextResponse.json(
        { error: error.message, alternative },
        { status: 409 },
      );
    }

    console.error("Booking creation failed", error);
    return NextResponse.json(
      { error: "We could not save that booking. Please try again." },
      { status: 500 },
    );
  }
}
