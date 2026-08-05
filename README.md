# SlotFlow

**An AI booking desk for a repair shop.** Appointment scheduling, an AI intake
agent, generated documents, and a live automation event log, in one app.

Built by [Accel](https://github.com/aceework11) at Acentra Automation as a
portfolio demo. Everything here is original work on a fictional business
(Northgate Appliance Service). No client data, no client code.

```bash
npm install
npm run dev
```

That is the whole setup. No database, no API key, no accounts. It runs.

---

## Why this app exists

Most portfolio demos prove one thing. This one runs the full loop a real
service business needs, so it demonstrates four capabilities at once:

| | What it shows |
|---|---|
| **Scheduling** | Real availability from service duration, shop hours, and live bookings. Conflicts rejected at the data layer |
| **AI agents** | Schema-constrained extraction with Claude, plus a deterministic fallback that keeps the demo working without a key |
| **Documents** | Confirmation and invoice generated per booking, laid out for print |
| **Automation** | Every state change emits the exact webhook body an n8n Webhook node would receive |

---

## The four things worth reading

### 1. The repository seam

[`lib/repository.ts`](lib/repository.ts) defines `BookingRepository` and one
in-memory implementation. Everything above it is storage agnostic.

Swapping the demo store for Postgres means writing one more class against the
same interface and changing the single export at the bottom of that file. No
page, route handler, or component changes. The conflict check lives inside
`create()` rather than in the route handler, so every caller inherits it and
two people cannot win the same slot.

### 2. The AI intake agent, and its fallback

[`lib/intake.ts`](lib/intake.ts) runs Claude with `output_config.format` bound
to a Zod schema, so the response is validated JSON rather than parsed prose.

When `ANTHROPIC_API_KEY` is absent, or the call fails for any reason, a
weighted keyword extractor runs instead and the UI labels the result as offline
mode. That fallback is the point rather than a shortcut: a public demo has to
work for someone who clones the repo with no key and no billing account, while
the real integration stays visible in the code.

Failure handling is explicit. A safety refusal returns HTTP 200 with no usable
content, so `stop_reason` is checked before the parsed output is read.

### 3. The n8n handoff

[`lib/events.ts`](lib/events.ts) emits an event for every state change carrying
the exact JSON body an outbound webhook would POST. One booking fans out into
three: `booking.created`, `document.generated`, `reminder.queued`. Cancelling
adds `booking.cancelled` and `slot.released`.

`/admin/events` renders those payloads verbatim, so the handoff is visible
rather than described. Point `WEBHOOK_URL` at an n8n Webhook node and these are
what arrive. Without it, events are marked **queued** rather than claiming a
delivery that never happened.

Companion workflows live in
[automation-blueprints](https://github.com/aceework11/automation-blueprints).

### 4. Availability

[`lib/availability.ts`](lib/availability.ts) computes slots on a 30 minute grid
and rejects any that overrun closing, collide with a live booking, or sit in
the past. Cancelled and no-show bookings release their slot back. Sunday is
closed and rendered as such.

All datetimes are anchored and formatted in UTC on purpose, so the server and
client always render the identical string. Without that pin, a booking made at
09:00 renders differently after hydration.

---

## Stack

Next.js 16 (App Router, Turbopack) · TypeScript strict · Tailwind v4 ·
Zod · Anthropic SDK · Vitest · lucide-react

Components are hand built and owned rather than pulled in from a kit, so the
design tokens in [`app/globals.css`](app/globals.css) are the only source of
visual values.

## Configuration

Both variables are optional. Copy [`.env.example`](.env.example) to
`.env.local` if you want either.

| Variable | Effect when unset |
|---|---|
| `ANTHROPIC_API_KEY` | Rule based extractor runs, UI shows offline mode |
| `WEBHOOK_URL` | Events recorded as queued rather than delivered |

## Tests

```bash
npm test        # 36 tests: availability, repository, intake extraction
npm run build   # TypeScript strict, zero errors
npx eslint .
```

Coverage is aimed at the logic that would actually break: slot collision and
closing-time maths, the conflict path, event fan out, cancellation releasing a
slot, and every branch of the offline extractor.

## Verified

Walked end to end with Playwright at 375, 768, and 1280 px: no horizontal
scroll on any route, no console errors, booking flow completes, all three
automation events fire, documents render, unknown references hit the not-found
state, and the admin empty state appears under a filter that matches nothing.

Every view ships designed loading, empty, and error states. Dark mode is
tested in both directions.

## Deploying

Deploy ready with [`vercel.json`](vercel.json). Import the repo on Vercel and
it builds with no configuration. Add `ANTHROPIC_API_KEY` in project settings
if you want the live agent.

## Known limits

Stated plainly, because a demo that hides its edges is not a useful sample.

- **State resets on cold start.** The store is in memory, which is the correct
  trade for a free public demo. The repository interface is the upgrade path.
- **No authentication.** `/admin` is openly reachable by design, and the page
  says so. Pretending otherwise would be a lie about the security model.
- **Reminders are queued, never sent.** The scheduling is real; the delivery is
  the automation layer's job.
- **Tax is a flat 20% placeholder** on the invoice, not a real tax engine.

## Licence

MIT
