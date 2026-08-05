import { NextResponse } from "next/server";

import { extractIntake } from "@/lib/intake";
import { intakeRequestSchema, fieldErrors } from "@/lib/schema";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON body." }, { status: 400 });
  }

  const parsed = intakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Check the message.", fields: fieldErrors(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const result = await extractIntake(parsed.data.message);
    return NextResponse.json({ result });
  } catch (error) {
    // extractIntake already falls back to rules internally, so reaching here
    // means something unexpected broke rather than the model being down.
    console.error("Intake extraction failed", error);
    return NextResponse.json(
      { error: "We could not read that just now. Please try again." },
      { status: 500 },
    );
  }
}
