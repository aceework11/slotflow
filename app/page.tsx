import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  FileText,
  Radio,
  Sparkles,
} from "lucide-react";

import { SiteHeader, SiteFooter } from "@/components/shell";
import { Badge, Card } from "@/components/ui";
import { SERVICES, SHOP_NAME } from "@/lib/services";
import { formatMoney } from "@/lib/utils";

const CAPABILITIES = [
  {
    icon: CalendarCheck,
    title: "Real availability",
    body: "Slots are computed from service duration, shop hours, and live bookings. Double booking is rejected at the data layer, not hidden in the form.",
    href: "/book",
    cta: "Open the booking flow",
  },
  {
    icon: Sparkles,
    title: "AI intake",
    body: "A customer describes the problem in their own words. Claude returns structured fields against a schema, and a rule based extractor takes over when no API key is present.",
    href: "/intake",
    cta: "Try the intake agent",
  },
  {
    icon: FileText,
    title: "Generated documents",
    body: "Every booking produces a confirmation and an invoice, laid out for print with a dedicated stylesheet rather than a screenshot of the screen.",
    href: "/admin",
    cta: "See the dashboard",
  },
  {
    icon: Radio,
    title: "Automation events",
    body: "Each change emits the exact JSON body an outbound webhook would POST. Point it at an n8n Webhook node and the payloads arrive unchanged.",
    href: "/admin/events",
    cta: "Read the event log",
  },
];

const STACK = [
  "Next.js 16",
  "TypeScript",
  "Tailwind v4",
  "Zod",
  "Claude API",
  "Vitest",
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-14 pb-12 sm:px-6 sm:pt-20">
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div>
              <Badge tone="accent">Portfolio demo</Badge>
              <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-text sm:text-5xl">
                An appointment desk that books, triages, and files the paperwork.
              </h1>
              <p className="mt-4 max-w-xl text-base text-muted">
                SlotFlow runs the whole loop for a repair shop: pick a slot,
                describe the fault, get a confirmation, and watch the automation
                events fire.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/book"
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-5 text-sm font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
                >
                  Book a slot
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/intake"
                  className="inline-flex h-10 items-center rounded-md border border-line bg-raised px-4 text-sm font-medium text-text transition-colors duration-150 hover:border-line-strong"
                >
                  Try AI intake
                </Link>
              </div>
            </div>

            {/* Four services, four rows. No filler cells. */}
            <Card className="p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-subtle">
                {SHOP_NAME}
              </p>
              <ul className="mt-3">
                {SERVICES.map((service, i) => (
                  <li
                    key={service.id}
                    className={`flex items-baseline justify-between gap-3 py-2.5 ${
                      i > 0 ? "border-t border-line" : ""
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium text-text">
                        {service.name}
                      </p>
                      <p className="tnum text-xs text-subtle">
                        {service.duration} min
                      </p>
                    </div>
                    <span className="tnum text-sm font-medium text-accent-line">
                      {formatMoney(service.priceCents)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="flex flex-col gap-3">
                  <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent-line">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div>
                    <h2 className="font-medium text-text">{item.title}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      {item.body}
                    </p>
                  </div>
                  <Link
                    href={item.href}
                    className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-accent-line transition-colors duration-150 hover:text-accent"
                  >
                    {item.cta}
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-6 sm:px-6">
            <span className="text-xs font-medium uppercase tracking-wide text-subtle">
              Built with
            </span>
            {STACK.map((tech) => (
              <span key={tech} className="font-mono text-xs text-muted">
                {tech}
              </span>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
