export type ServiceId =
  | "diagnostic"
  | "repair"
  | "installation"
  | "maintenance";

export interface Service {
  id: ServiceId;
  name: string;
  /** Minutes. Drives how many grid slots a booking consumes. */
  duration: number;
  priceCents: number;
  summary: string;
}

export type BookingStatus =
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";

export type Urgency = "low" | "normal" | "high";

export interface Booking {
  id: string;
  /** Human-facing reference, shown on documents. */
  ref: string;
  serviceId: ServiceId;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  urgency: Urgency;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  createdAt: string;
  /** Present when the booking came through the AI intake path. */
  intakeSummary?: string;
}

export interface NewBooking {
  serviceId: ServiceId;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  urgency: Urgency;
  startsAt: string;
  intakeSummary?: string;
}

export type EventType =
  | "booking.created"
  | "booking.cancelled"
  | "document.generated"
  | "reminder.queued"
  | "slot.released";

export type EventStatus = "delivered" | "queued" | "failed";

export interface AutomationEvent {
  id: string;
  type: EventType;
  at: string;
  bookingRef: string;
  status: EventStatus;
  /** The body an outbound webhook would POST. This is the n8n handoff. */
  payload: Record<string, unknown>;
}

export interface Slot {
  startsAt: string;
  endsAt: string;
  available: boolean;
}

export interface IntakeResult {
  issue: string;
  urgency: Urgency;
  timePreference: "morning" | "afternoon" | "any";
  suggestedServiceId: ServiceId;
  summary: string;
  /** 0 to 1. Below INTAKE_REVIEW_THRESHOLD the UI asks for confirmation. */
  confidence: number;
  source: "claude" | "rules";
}
