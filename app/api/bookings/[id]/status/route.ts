import { NextResponse } from "next/server";

import { bookings, NotFoundError, SlotConflictError } from "@/lib/repository";
import { statusChangeSchema, fieldErrors } from "@/lib/schema";
import { isTrustedOrigin } from "@/lib/origin";

/** Next 16 delivers route params as a Promise. */
export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request refused." }, { status: 403 });
  }

  const { id } = await ctx.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON body." }, { status: 400 });
  }

  const parsed = statusChangeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Unknown status.", fields: fieldErrors(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const booking = await bookings.setStatus(id, parsed.data.status);
    return NextResponse.json({ booking });
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    // Reinstating a cancelled booking whose slot was taken in the meantime.
    if (error instanceof SlotConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Status change failed", error);
    return NextResponse.json(
      { error: "We could not update that booking." },
      { status: 500 },
    );
  }
}
