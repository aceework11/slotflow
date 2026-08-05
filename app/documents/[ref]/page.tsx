import { notFound } from "next/navigation";
import Link from "next/link";

import { SiteHeader, SiteFooter } from "@/components/shell";
import { PrintButton } from "@/components/print-button";
import { Badge } from "@/components/ui";
import { bookings } from "@/lib/repository";
import { getService, SHOP_ADDRESS, SHOP_EMAIL, SHOP_NAME } from "@/lib/services";
import { formatDateLong, formatMoney, formatTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ref: string }>;
}) {
  const { ref } = await params;
  return { title: `Documents ${ref.toUpperCase()} — SlotFlow` };
}

export default async function DocumentPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { ref } = await params;
  const { view } = await searchParams;

  const booking = await bookings.getByRef(ref);
  if (!booking) notFound();

  const service = getService(booking.serviceId);
  const showInvoice = view === "invoice";

  const taxCents = Math.round(service.priceCents * 0.2);
  const totalCents = service.priceCents + taxCents;

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <div className="no-print mb-5 flex flex-wrap items-center gap-2">
          <Link
            href={`/documents/${booking.ref}`}
            aria-current={!showInvoice ? "page" : undefined}
            className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium transition-colors duration-150 ${
              !showInvoice
                ? "border-accent bg-accent-soft text-text"
                : "border-line bg-raised text-muted hover:border-line-strong"
            }`}
          >
            Confirmation
          </Link>
          <Link
            href={`/documents/${booking.ref}?view=invoice`}
            aria-current={showInvoice ? "page" : undefined}
            className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium transition-colors duration-150 ${
              showInvoice
                ? "border-accent bg-accent-soft text-text"
                : "border-line bg-raised text-muted hover:border-line-strong"
            }`}
          >
            Invoice
          </Link>
          <PrintButton className="ml-auto" />
        </div>

        <article className="print-sheet rounded-lg border border-line bg-surface p-6 sm:p-8">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-lg font-semibold text-text">{SHOP_NAME}</p>
              <p className="mt-0.5 text-xs text-subtle">{SHOP_ADDRESS}</p>
              <p className="text-xs text-subtle">{SHOP_EMAIL}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium uppercase tracking-wide text-subtle">
                {showInvoice ? "Invoice" : "Booking confirmation"}
              </p>
              <p className="font-mono text-sm text-text">{booking.ref}</p>
              <Badge
                tone={booking.status === "cancelled" ? "danger" : "accent"}
                className="mt-1.5"
              >
                {booking.status.replace("_", " ")}
              </Badge>
            </div>
          </header>

          <section className="grid gap-6 py-5 sm:grid-cols-2">
            <div>
              <h2 className="text-xs font-medium uppercase tracking-wide text-subtle">
                Customer
              </h2>
              <p className="mt-1.5 text-sm text-text">{booking.customerName}</p>
              <p className="text-sm text-muted">{booking.customerEmail}</p>
              <p className="text-sm text-muted">{booking.customerPhone}</p>
            </div>
            <div>
              <h2 className="text-xs font-medium uppercase tracking-wide text-subtle">
                Appointment
              </h2>
              <p className="mt-1.5 text-sm text-text">
                {formatDateLong(booking.startsAt)}
              </p>
              <p className="tnum text-sm text-muted">
                {formatTime(booking.startsAt)} to {formatTime(booking.endsAt)}
              </p>
              <p className="text-sm text-muted">{service.name}</p>
            </div>
          </section>

          {showInvoice ? (
            <section className="border-t border-line pt-5">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th scope="col" className="pb-2 text-xs font-medium uppercase tracking-wide text-subtle">
                      Description
                    </th>
                    <th scope="col" className="pb-2 text-right text-xs font-medium uppercase tracking-wide text-subtle">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-line">
                    <td className="py-2.5">
                      <p className="text-text">{service.name}</p>
                      <p className="tnum text-xs text-subtle">
                        {service.duration} minutes on site
                      </p>
                    </td>
                    <td className="tnum py-2.5 text-right text-text">
                      {formatMoney(service.priceCents)}
                    </td>
                  </tr>
                  <tr className="border-b border-line">
                    <td className="py-2.5 text-muted">Tax at 20%</td>
                    <td className="tnum py-2.5 text-right text-muted">
                      {formatMoney(taxCents)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 font-medium text-text">Total due</td>
                    <td className="tnum py-3 text-right text-base font-semibold text-text">
                      {formatMoney(totalCents)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-4 text-xs text-subtle">
                Parts are quoted separately after the technician confirms the
                fault. Payment is due on completion.
              </p>
            </section>
          ) : (
            <section className="border-t border-line pt-5">
              <h2 className="text-xs font-medium uppercase tracking-wide text-subtle">
                What you told us
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                {booking.notes || "No description was given at booking."}
              </p>

              {booking.intakeSummary && (
                <>
                  <h2 className="mt-5 text-xs font-medium uppercase tracking-wide text-subtle">
                    Technician note from intake
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    {booking.intakeSummary}
                  </p>
                </>
              )}

              <h2 className="mt-5 text-xs font-medium uppercase tracking-wide text-subtle">
                Before we arrive
              </h2>
              <ul className="mt-1.5 flex flex-col gap-1 text-sm text-muted">
                <li>Clear a working space around the appliance.</li>
                <li>Keep pets in another room while the technician is on site.</li>
                <li>Have the model number to hand if you can find it.</li>
              </ul>
            </section>
          )}

          <footer className="mt-6 border-t border-line pt-4 text-xs text-subtle">
            Generated by SlotFlow for {SHOP_NAME}. This is sample data from a
            portfolio demo and is not a real invoice.
          </footer>
        </article>
      </main>

      <SiteFooter />
    </>
  );
}
