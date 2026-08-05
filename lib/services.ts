import type { Service, ServiceId } from "./types";

/**
 * The demo business is Northgate Appliance Service, a fictional repair shop.
 * Fictional on purpose: this portfolio carries no client data.
 */
export const SHOP_NAME = "Northgate Appliance Service";
export const SHOP_ADDRESS = "18 Kelvin Row, Northgate";
export const SHOP_EMAIL = "bookings@northgate.example";

export const SERVICES: Service[] = [
  {
    id: "diagnostic",
    name: "Diagnostic visit",
    duration: 45,
    priceCents: 8900,
    summary:
      "A technician inspects the appliance, confirms the fault, and quotes the repair. The fee comes off the repair price if you go ahead.",
  },
  {
    id: "repair",
    name: "Standard repair",
    duration: 90,
    priceCents: 18000,
    summary:
      "Covers the common failures: leaks, drainage faults, thermostats, door seals, and drum bearings. Parts billed separately.",
  },
  {
    id: "installation",
    name: "Appliance installation",
    duration: 120,
    priceCents: 24000,
    summary:
      "Delivery positioning, plumbing and electrical hookup, a test cycle, and removal of the old unit.",
  },
  {
    id: "maintenance",
    name: "Maintenance tune up",
    duration: 60,
    priceCents: 12000,
    summary:
      "A yearly service: filters, hoses, seals, and a full drain clean. Booked ahead of the busy season.",
  },
];

const BY_ID = new Map<ServiceId, Service>(SERVICES.map((s) => [s.id, s]));

export function getService(id: ServiceId): Service {
  const service = BY_ID.get(id);
  if (!service) throw new Error(`Unknown service: ${id}`);
  return service;
}

export function isServiceId(value: string): value is ServiceId {
  return BY_ID.has(value as ServiceId);
}

/** Shop hours, in shop time. Slots sit on a 30 minute grid. */
export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 17;
export const SLOT_MINUTES = 30;

/** Sunday is closed. 0 is Sunday in getUTCDay(). */
export const CLOSED_WEEKDAYS = [0];

/** Below this the intake UI asks the customer to confirm before booking. */
export const INTAKE_REVIEW_THRESHOLD = 0.6;
