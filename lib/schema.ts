import { z } from "zod";

/**
 * One schema shared by the client form and the server route handler.
 * Validation always runs server side; the client copy is a convenience,
 * never the guard.
 */

export const serviceIdSchema = z.enum([
  "diagnostic",
  "repair",
  "installation",
  "maintenance",
]);

export const urgencySchema = z.enum(["low", "normal", "high"]);

export const newBookingSchema = z.object({
  serviceId: serviceIdSchema,
  customerName: z
    .string()
    .trim()
    .min(2, "Enter the name the appointment is under.")
    .max(120, "That name is too long for our records."),
  customerEmail: z
    .string()
    .trim()
    .email("Enter an email address we can send the confirmation to."),
  customerPhone: z
    .string()
    .trim()
    .min(6, "Enter a phone number the technician can reach.")
    .max(32, "That phone number is too long."),
  notes: z.string().trim().max(2000, "Please shorten the description.").default(""),
  urgency: urgencySchema.default("normal"),
  startsAt: z.string().datetime({ message: "Choose a time slot." }),
  intakeSummary: z.string().trim().max(2000).optional(),
});

export const intakeRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more so we can match the right service.")
    .max(2000, "Please shorten the description."),
});

export const statusChangeSchema = z.object({
  status: z.enum(["confirmed", "completed", "cancelled", "no_show"]),
});

export const dayKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a YYYY-MM-DD date.");

export type NewBookingInput = z.infer<typeof newBookingSchema>;

/** Flattens Zod issues into a field-keyed map the form can render. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
