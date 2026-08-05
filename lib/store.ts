import type { AutomationEvent, Booking } from "./types";
import { buildSeedBookings } from "./seed";

/**
 * The demo runs on an in-memory store so the repo clones and runs with no
 * database, no keys, and no cost. State resets on cold start, which is the
 * correct trade for a public demo and is stated in the README.
 *
 * Cached on globalThis so dev server hot reloads do not wipe the data
 * mid-session. Standard Next.js pattern.
 */
export interface StoreState {
  bookings: Booking[];
  events: AutomationEvent[];
  /** Booking references. Separate from events so refs stay consecutive. */
  sequence: number;
  eventSequence: number;
}

const KEY = Symbol.for("slotflow.store");

type GlobalWithStore = typeof globalThis & { [KEY]?: StoreState };

function createState(): StoreState {
  return {
    bookings: buildSeedBookings(),
    events: [],
    sequence: 0,
    eventSequence: 0,
  };
}

export function getState(): StoreState {
  const g = globalThis as GlobalWithStore;
  if (!g[KEY]) {
    g[KEY] = createState();
  }
  return g[KEY];
}

/** Test helper. Never called by application code. */
export function resetState(): void {
  (globalThis as GlobalWithStore)[KEY] = createState();
}
