import { NextResponse } from "next/server";

import { bookings } from "@/lib/repository";
import { slotsForDay } from "@/lib/availability";
import { dayKeySchema, serviceIdSchema } from "@/lib/schema";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const day = dayKeySchema.safeParse(searchParams.get("day"));
  const serviceId = serviceIdSchema.safeParse(searchParams.get("serviceId"));

  if (!day.success || !serviceId.success) {
    return NextResponse.json(
      { error: "Provide a valid day and service." },
      { status: 400 },
    );
  }

  const all = await bookings.list();
  return NextResponse.json({
    slots: slotsForDay(day.data, serviceId.data, all),
  });
}
