import type { Booking, BookingStatus, ServiceId, Urgency } from "./types";
import { getService } from "./services";
import { addMinutes, atTime, relativeDay } from "./utils";

/**
 * Seed data deliberately includes the shapes that break naive layouts:
 * a 30 character name, a 2 character name, a four line note, an empty
 * note, and a full day with no free slots. Per vibe-frontend.md Phase C,
 * the mock has to survive reality.
 */
interface SeedSpec {
  dayOffset: number;
  hour: number;
  minute?: number;
  serviceId: ServiceId;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  urgency: Urgency;
  status: BookingStatus;
  intakeSummary?: string;
}

const SPECS: SeedSpec[] = [
  {
    dayOffset: -6,
    hour: 10,
    serviceId: "repair",
    customerName: "Marisol Ferreira-Whitcombe",
    customerEmail: "marisol.fw@example.com",
    customerPhone: "+44 7700 900118",
    notes:
      "Front loader stops mid cycle and shows an F08 code. It started after we moved the machine to the new utility room, so it may be the levelling rather than the heater. The drum also knocks on spin, loudly enough to hear upstairs. Access is through the side gate, the code is on the booking.",
    urgency: "normal",
    status: "completed",
  },
  {
    dayOffset: -4,
    hour: 14,
    minute: 30,
    serviceId: "diagnostic",
    customerName: "Tom Ng",
    customerEmail: "t.ng@example.com",
    customerPhone: "+44 7700 900204",
    notes: "",
    urgency: "low",
    status: "completed",
  },
  {
    dayOffset: -2,
    hour: 11,
    serviceId: "maintenance",
    customerName: "Priya Raghunathan",
    customerEmail: "priya.r@example.com",
    customerPhone: "+44 7700 900377",
    notes: "Annual service on the dishwasher and the washer, both under five years old.",
    urgency: "low",
    status: "no_show",
  },
  {
    dayOffset: -1,
    hour: 9,
    serviceId: "installation",
    customerName: "Declan O'Sullivan",
    customerEmail: "declan.osullivan@example.com",
    customerPhone: "+44 7700 900455",
    notes: "New integrated dishwasher, old unit needs taking away.",
    urgency: "normal",
    status: "completed",
  },
  {
    dayOffset: 0,
    hour: 9,
    minute: 30,
    serviceId: "diagnostic",
    customerName: "Amara Okonkwo",
    customerEmail: "a.okonkwo@example.com",
    customerPhone: "+44 7700 900512",
    notes: "Fridge freezer running warm on the fridge side only.",
    urgency: "high",
    status: "confirmed",
    intakeSummary:
      "Fridge compartment warm while freezer holds temperature. Suggests a failed damper or fan rather than the compressor. Customer flagged it as urgent, food spoiling.",
  },
  {
    dayOffset: 0,
    hour: 11,
    serviceId: "repair",
    customerName: "Bea Lim",
    customerEmail: "bea.lim@example.com",
    customerPhone: "+44 7700 900640",
    notes: "Water pooling under the machine after every wash.",
    urgency: "high",
    status: "confirmed",
  },
  {
    dayOffset: 0,
    hour: 14,
    serviceId: "maintenance",
    customerName: "Kristoffer Vandenberghe",
    customerEmail: "k.vandenberghe@example.com",
    customerPhone: "+44 7700 900733",
    notes: "Tumble dryer smells scorched when it runs a long cycle.",
    urgency: "normal",
    status: "confirmed",
  },
  {
    dayOffset: 1,
    hour: 9,
    serviceId: "repair",
    customerName: "Yusuf Al-Mansouri",
    customerEmail: "y.almansouri@example.com",
    customerPhone: "+44 7700 900861",
    notes: "Oven door will not latch, seal looks perished along the bottom edge.",
    urgency: "normal",
    status: "confirmed",
  },
  {
    dayOffset: 1,
    hour: 13,
    serviceId: "diagnostic",
    customerName: "Hana Kobayashi",
    customerEmail: "h.kobayashi@example.com",
    customerPhone: "+44 7700 900902",
    notes: "Induction hob cuts out on the front right ring only.",
    urgency: "normal",
    status: "confirmed",
    intakeSummary:
      "Single induction zone cutting out while the others hold. Points at the zone coil or its control board rather than the supply.",
  },
  {
    dayOffset: 2,
    hour: 10,
    minute: 30,
    serviceId: "installation",
    customerName: "Ruth Adeyemi",
    customerEmail: "ruth.adeyemi@example.com",
    customerPhone: "+44 7700 900947",
    notes: "Washer dryer going into a first floor flat, stair access only.",
    urgency: "low",
    status: "confirmed",
  },
  {
    dayOffset: 3,
    hour: 15,
    serviceId: "repair",
    customerName: "Ana Beatriz Salgado Moreira",
    customerEmail: "ab.salgado@example.com",
    customerPhone: "+44 7700 901033",
    notes: "Freezer icing up along the back wall within a week of defrosting.",
    urgency: "normal",
    status: "cancelled",
  },
];

function ref(index: number): string {
  return `NG-${String(1040 + index).padStart(4, "0")}`;
}

export function buildSeedBookings(now: Date = new Date()): Booking[] {
  return SPECS.map((spec, index) => {
    const day = relativeDay(spec.dayOffset, now);
    const startsAt = atTime(day, spec.hour, spec.minute ?? 0);
    const service = getService(spec.serviceId);

    return {
      id: `bk_seed_${index + 1}`,
      ref: ref(index),
      serviceId: spec.serviceId,
      customerName: spec.customerName,
      customerEmail: spec.customerEmail,
      customerPhone: spec.customerPhone,
      notes: spec.notes,
      urgency: spec.urgency,
      startsAt,
      endsAt: addMinutes(startsAt, service.duration),
      status: spec.status,
      createdAt: addMinutes(startsAt, -60 * 24 * 3),
      intakeSummary: spec.intakeSummary,
    } satisfies Booking;
  });
}

/** Next free reference number after the seed block. */
export const SEED_REF_COUNT = SPECS.length;
