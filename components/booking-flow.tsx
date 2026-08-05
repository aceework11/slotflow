"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarX2, Check, PartyPopper } from "lucide-react";

import {
  Button,
  Card,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { EmptyState, ErrorState, SkeletonGrid } from "@/components/states";
import { SERVICES, getService } from "@/lib/services";
import { isOpenOn } from "@/lib/availability";
import type { Booking, ServiceId, Slot, Urgency } from "@/lib/types";
import { formatDate, formatMoney, formatTime, relativeDay } from "@/lib/utils";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; slots: Slot[] }
  | { status: "error"; message: string };

interface Prefill {
  serviceId: ServiceId;
  urgency: Urgency;
  notes: string;
  intakeSummary: string;
}

export function BookingFlow({
  today,
  prefill,
}: {
  today: string;
  prefill?: Prefill;
}) {
  const days = React.useMemo(
    () => Array.from({ length: 14 }, (_, i) => relativeDay(i, new Date(`${today}T12:00:00.000Z`))),
    [today],
  );

  const [serviceId, setServiceId] = React.useState<ServiceId>(
    prefill?.serviceId ?? "diagnostic",
  );
  const [day, setDay] = React.useState(days[0]);
  const [load, setLoad] = React.useState<LoadState>({ status: "loading" });
  const [selected, setSelected] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [notes, setNotes] = React.useState(prefill?.notes ?? "");
  const [urgency, setUrgency] = React.useState<Urgency>(
    prefill?.urgency ?? "normal",
  );

  const [submitting, setSubmitting] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [booked, setBooked] = React.useState<Booking | null>(null);

  const service = getService(serviceId);

  /** Any change that invalidates the current slot list goes through here. */
  function refetch(apply: () => void) {
    apply();
    setLoad({ status: "loading" });
    setSelected(null);
  }

  // The loading reset lives in the handlers below, not here. Setting state
  // synchronously in an effect body causes a cascading render, and the effect
  // only needs to own the async fetch.
  React.useEffect(() => {
    let cancelled = false;

    // Without a timeout a hung request never rejects, the error state never
    // fires, and the skeleton spins forever.
    fetch(`/api/slots?day=${day}&serviceId=${serviceId}`, {
      signal: AbortSignal.timeout(15_000),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Availability lookup failed");
        return res.json();
      })
      .then((data: { slots: Slot[] }) => {
        if (!cancelled) setLoad({ status: "ready", slots: data.slots });
      })
      .catch(() => {
        if (!cancelled) {
          setLoad({
            status: "error",
            message:
              "We could not load the times for that day. Check your connection and try again.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [day, serviceId, reloadKey]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;

    setSubmitting(true);
    setErrors({});
    setFormError(null);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          serviceId,
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          notes,
          urgency,
          startsAt: selected,
          intakeSummary: prefill?.intakeSummary || undefined,
        }),
      });

      const data = await res.json();

      if (res.status === 409) {
        setFormError(
          data.alternative
            ? `${data.error} The next free slot is ${formatDate(data.alternative.startsAt)} at ${formatTime(data.alternative.startsAt)}.`
            : data.error,
        );
        refetch(() => setReloadKey((k) => k + 1));
        return;
      }

      if (!res.ok) {
        setErrors(data.fields ?? {});
        setFormError(data.error ?? "Please check the form and try again.");
        return;
      }

      setBooked(data.booking);
    } catch {
      setFormError(
        "We could not reach the booking service. Please try again in a moment.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (booked) {
    return <BookingConfirmed booking={booked} />;
  }

  const available = load.status === "ready" ? load.slots.filter((s) => s.available) : [];

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {/* min-w-0 matters: a grid item defaults to min-width:auto, so the
          scrolling day picker inside would otherwise stretch the whole
          column and push the page sideways on a phone. */}
      <div className="flex min-w-0 flex-col gap-6">
        {/* Step 1: service */}
        <Card>
          <h2 className="text-sm font-medium text-text">Choose a service</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {SERVICES.map((s) => {
              const active = s.id === serviceId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => refetch(() => setServiceId(s.id))}
                  aria-pressed={active}
                  className={`rounded-md border p-3 text-left transition-colors duration-150 ${
                    active
                      ? "border-accent bg-accent-soft"
                      : "border-line bg-raised hover:border-line-strong"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-text">{s.name}</span>
                    <span className="tnum text-xs font-medium text-accent-line">
                      {formatMoney(s.priceCents)}
                    </span>
                  </div>
                  <p className="tnum mt-0.5 text-xs text-subtle">
                    {s.duration} min
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {s.summary}
                  </p>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Step 2: day and time */}
        <Card>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-medium text-text">Pick a time</h2>
            <p className="tnum text-xs text-subtle">
              {service.duration} minute appointment
            </p>
          </div>

          <div
            role="group"
            aria-label="Choose a day"
            className="mt-3 -mx-1 flex min-w-0 gap-1.5 overflow-x-auto px-1 pb-1"
          >
            {days.map((d) => {
              const active = d === day;
              const open = isOpenOn(d);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={!open}
                  title={open ? undefined : "Closed"}
                  onClick={() => refetch(() => setDay(d))}
                  aria-pressed={active}
                  className={`shrink-0 rounded-md border px-3 py-2 text-center transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-35 ${
                    active
                      ? "border-accent bg-accent-soft"
                      : "border-line bg-raised enabled:hover:border-line-strong"
                  }`}
                >
                  <span className="block text-xs text-subtle">
                    {formatDate(`${d}T12:00:00.000Z`).split(" ")[0]}
                  </span>
                  <span className="tnum block text-sm font-medium text-text">
                    {formatDate(`${d}T12:00:00.000Z`).split(" ").slice(1).join(" ")}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            {load.status === "loading" && <SkeletonGrid cells={8} />}

            {load.status === "error" && (
              <ErrorState
                title="Times did not load"
                body={load.message}
                onRetry={() => refetch(() => setReloadKey((k) => k + 1))}
              />
            )}

            {load.status === "ready" && available.length === 0 && (
              <EmptyState
                icon={<CalendarX2 className="size-5" aria-hidden />}
                title="Nothing free that day"
                body="Every slot is booked or the shop is closed. Try the next day along, or pick a shorter service."
              />
            )}

            {load.status === "ready" && available.length > 0 && (
              <div
                role="group"
                aria-label="Choose a time"
                className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5"
              >
                {load.slots.map((slot) => {
                  const active = slot.startsAt === selected;
                  return (
                    <button
                      key={slot.startsAt}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelected(slot.startsAt)}
                      aria-pressed={active}
                      className={`tnum h-10 rounded-md border text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-35 ${
                        active
                          ? "border-accent bg-accent text-accent-fg"
                          : "border-line bg-raised text-text hover:border-line-strong"
                      }`}
                    >
                      {formatTime(slot.startsAt)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Step 3: details */}
      <Card className="flex h-fit min-w-0 flex-col gap-4 lg:sticky lg:top-20">
        <h2 className="text-sm font-medium text-text">Your details</h2>

        <Field label="Full name" htmlFor="name" required error={errors.customerName}>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </Field>

        <Field label="Email" htmlFor="email" required error={errors.customerEmail}>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </Field>

        <Field label="Phone" htmlFor="phone" required error={errors.customerPhone}>
          <Input
            id="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="tel"
          />
        </Field>

        <Field
          label="What is happening?"
          htmlFor="notes"
          hint="The technician reads this before arriving."
          error={errors.notes}
        >
          <Textarea
            id="notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>

        <Field label="Urgency" htmlFor="urgency">
          <Select
            id="urgency"
            value={urgency}
            onChange={(e) => setUrgency(e.target.value as Urgency)}
          >
            <option value="low">Low, no rush</option>
            <option value="normal">Normal</option>
            <option value="high">High, it is getting worse</option>
          </Select>
        </Field>

        <div className="rounded-md border border-line bg-raised px-3 py-2.5">
          <p className="text-xs text-subtle">Selected</p>
          {selected ? (
            <p className="tnum mt-0.5 text-sm font-medium text-text">
              {formatDate(selected)} at {formatTime(selected)}
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-muted">No time chosen yet</p>
          )}
          <p className="tnum mt-1 text-xs text-subtle">
            {service.name}, {formatMoney(service.priceCents)}
          </p>
        </div>

        {formError && (
          <p className="text-sm text-danger" role="alert">
            {formError}
          </p>
        )}

        <Button type="submit" pending={submitting} disabled={!selected}>
          {submitting ? "Booking" : "Confirm booking"}
        </Button>
        <p className="text-xs text-subtle">
          Demo only. No email is sent and no card is charged.
        </p>
      </Card>
    </form>
  );
}

function BookingConfirmed({ booking }: { booking: Booking }) {
  const service = getService(booking.serviceId);
  return (
    <Card className="mx-auto max-w-lg text-center">
      <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-success-soft text-success">
        <PartyPopper className="size-5" aria-hidden />
      </span>
      <h2 className="mt-3 text-lg font-medium text-text">You are booked in</h2>
      <p className="mt-1 text-sm text-muted">
        Reference <span className="font-mono text-text">{booking.ref}</span>
      </p>

      <dl className="mt-4 grid gap-2 text-left">
        <Row label="Service" value={service.name} />
        <Row
          label="When"
          value={`${formatDate(booking.startsAt)} at ${formatTime(booking.startsAt)}`}
        />
        <Row label="Name" value={booking.customerName} />
        <Row label="Total" value={formatMoney(service.priceCents)} />
      </dl>

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link
          href={`/documents/${booking.ref}`}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
        >
          <Check className="size-4" aria-hidden />
          View documents
        </Link>
        <Link
          href="/admin/events"
          className="inline-flex h-10 items-center rounded-md border border-line bg-raised px-4 text-sm font-medium text-text transition-colors duration-150 hover:border-line-strong"
        >
          See the events it fired
        </Link>
      </div>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
      <dt className="text-xs text-subtle">{label}</dt>
      <dd className="text-sm text-text">{value}</dd>
    </div>
  );
}
