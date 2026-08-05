import Link from "next/link";

import { SiteHeader, SiteFooter, Page } from "@/components/shell";
import { AdminTable } from "@/components/admin-table";
import { Card, Stat } from "@/components/ui";
import { bookings as repo } from "@/lib/repository";
import { blocksSlot } from "@/lib/availability";
import { dayKey, formatMoney, formatTime } from "@/lib/utils";
import { getService } from "@/lib/services";

export const metadata = {
  title: "Dashboard — SlotFlow",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const all = await repo.list();
  const today = dayKey(new Date());

  const todays = all.filter((b) => dayKey(b.startsAt) === today);
  const upcoming = todays.filter(blocksSlot).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const weekAhead = all.filter((b) => {
    const days =
      (new Date(b.startsAt).getTime() - new Date(`${today}T00:00:00.000Z`).getTime()) /
      86_400_000;
    return days >= 0 && days < 7 && blocksSlot(b);
  });

  const revenueCents = weekAhead.reduce(
    (sum, b) => sum + getService(b.serviceId).priceCents,
    0,
  );

  const settled = all.filter(
    (b) => b.status === "completed" || b.status === "no_show",
  );
  const noShowRate = settled.length
    ? Math.round(
        (settled.filter((b) => b.status === "no_show").length / settled.length) * 100,
      )
    : 0;

  return (
    <>
      <SiteHeader />
      <Page
        title="Dashboard"
        lede="Every appointment in the demo dataset. This route has no authentication on purpose, because it is a public demo and pretending otherwise would be a lie about the security model."
      >
        <div className="flex flex-col gap-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Today" value={todays.length} hint="appointments on the books" />
            <Stat label="Next 7 days" value={weekAhead.length} hint="live bookings" />
            <Stat
              label="Booked value"
              value={formatMoney(revenueCents)}
              hint="services only, parts excluded"
            />
            <Stat
              label="No show rate"
              value={`${noShowRate}%`}
              hint={`across ${settled.length} settled visits`}
            />
          </div>

          <Card className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-text">Today at a glance</h2>
              <Link
                href="/admin/events"
                className="text-xs font-medium text-accent-line transition-colors duration-150 hover:text-accent"
              >
                Automation events
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                Nothing scheduled for today. The next booking shows up here as
                soon as one lands.
              </p>
            ) : (
              <ol className="mt-3 flex flex-col gap-2">
                {upcoming.map((b) => (
                  <li
                    key={b.id}
                    className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-md border border-line bg-raised px-3 py-2"
                  >
                    <span className="tnum text-sm font-medium text-accent-line">
                      {formatTime(b.startsAt)}
                    </span>
                    <span className="text-sm text-text">{b.customerName}</span>
                    <span className="text-xs text-subtle">
                      {getService(b.serviceId).name}
                    </span>
                    {b.urgency === "high" && (
                      <span className="ml-auto text-xs font-medium text-danger">
                        urgent
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <AdminTable bookings={all} />
        </div>
      </Page>
      <SiteFooter />
    </>
  );
}
