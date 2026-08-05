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

![Booking flow](docs/screenshots/02-booking.png)

*Availability is computed, not hardcoded. Sunday is greyed out because the shop
is closed, past slots are disabled, and the grid re-computes when you change
service because a 90 minute repair does not fit where a 45 minute diagnostic
would.*

<table>
<tr>
<td width="50%"><img src="docs/screenshots/03-intake.png" alt="AI intake"></td>
<td width="50%"><img src="docs/screenshots/04-dashboard.png" alt="Admin dashboard"></td>
</tr>
<tr>
<td><b>AI intake.</b> Free text in, structured fields out, with the matched
service and a confidence score. Runs on Claude when a key is present and on a
deterministic extractor when it is not.</td>
<td><b>Admin dashboard.</b> Live stats, today's calendar, and a filterable
table. Dark mode is a designed theme, not an inverted filter.</td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/05-events.png" alt="Automation events"></td>
<td width="50%"><img src="docs/screenshots/06-invoice.png" alt="Generated invoice"></td>
</tr>
<tr>
<td><b>Automation events.</b> The exact JSON body an outbound webhook POSTs.
This is the handoff to n8n, shown rather than described.</td>
<td><b>Generated documents.</b> Confirmation and invoice per booking, laid out
for print with a dedicated stylesheet.</td>
</tr>
</table>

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
page, route handler, or component changes.

Validation lives inside `create()` rather than in the route handler, so every
caller inherits it. It asks the availability engine whether it would have
offered that exact slot, which covers shop hours, grid alignment, past dates,
closing overrun, and collisions in one check. Validating only in the form
would mean `curl` could book 03:00 on a Sunday. Within a single process two
callers cannot win the same slot; across processes that guarantee belongs to
the database you swap in, which is one more reason the seam exists.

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
rather than described. Set `WEBHOOK_URL` and each event is POSTed once, outside
the request path with a 5 second timeout, so a slow automation endpoint can
never fail a customer's booking. The badge reports what actually happened:
**delivered** on a 2xx, **failed** on anything else, and **queued** when no
target is configured. No status here is asserted without a response behind it.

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
| `WEBHOOK_URL` | Events stay queued, nothing is POSTed |

The configured `WEBHOOK_URL` is never rendered to the page. An n8n production
webhook URL is bearer-grade, and `/admin` has no authentication.

## Tests

```bash
npm test        # 48 tests: availability, repository, intake extraction
npm run build   # TypeScript strict, zero errors
npx eslint .
```

Coverage is aimed at the logic that would actually break: slot collision and
closing-time maths, the conflict path, event fan out, cancellation releasing a
slot, and every branch of the offline extractor.

## Verified

**Runs in CI on every push** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):
ESLint, the full test suite, and a production build with no
`ANTHROPIC_API_KEY` present, which proves the offline path works for anyone
cloning this cold.

**Checked locally, not committed as a suite:** a Playwright walkthrough at
375, 768, and 1280 px covering the whole booking flow, the loading, empty, and
error state of every view, and both theme directions. It found six real
horizontal-scroll bugs, all fixed. That harness is not in this repo, so treat
this paragraph as a statement about how the app was developed rather than
something you can re-run from a clone.

**Reviewed adversarially.** A fresh-context audit against the security and
code-review checklists produced twenty-plus findings that are fixed here,
including unvalidated booking times, an unrate-limited billable endpoint, and
a webhook status that reported deliveries it never made.

## Deploying

Deploy ready with [`vercel.json`](vercel.json). Import the repo on Vercel and
it builds with no configuration. Security headers are set in
[`next.config.ts`](next.config.ts) rather than only in `vercel.json`, so a
self-hosted `next start` gets them too.

Adding `ANTHROPIC_API_KEY` in project settings enables the live agent **and
starts billing your account on a public endpoint**. The built-in per-IP limit
is per-instance only, so put a real limiter in front of it before leaving a
key on a public deployment.

## Known limits

Stated plainly, because a demo that hides its edges is not a useful sample.

- **State resets on cold start.** The store is in memory, which is the correct
  trade for a free public demo. It is also per-process, so a multi-instance
  serverless deployment will not share bookings between requests. The
  repository interface is the upgrade path.
- **No authentication.** `/admin` is openly reachable by design, and the page
  says so. `/documents/[ref]` is likewise unauthenticated and the references
  are sequential, so anyone can enumerate the demo's fictional customers.
  Both are deliberate for a demo and both would be unacceptable with real data.
- **Rate limiting is a speed bump, not a guarantee.** `/api/intake` is capped
  at 5 requests per minute per IP because it spends money on the Anthropic
  API. The bucket is in memory, so a multi-instance deployment multiplies the
  effective limit. A real deployment wants Redis or the platform limiter.
- **Reminders are queued, never sent.** The scheduling is real; the delivery is
  the automation layer's job.
- **Tax is a flat 20% placeholder** on the invoice, not a real tax engine.

## Licence

MIT
