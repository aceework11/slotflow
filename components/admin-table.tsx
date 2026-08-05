"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarSearch, FileText } from "lucide-react";

import { Badge, Button, Card, Input, Select } from "@/components/ui";
import { EmptyState } from "@/components/states";
import { SERVICES, getService } from "@/lib/services";
import type { Booking, BookingStatus } from "@/lib/types";
import { formatDate, formatTime } from "@/lib/utils";

const STATUS_TONE: Record<BookingStatus, "neutral" | "accent" | "success" | "danger"> = {
  confirmed: "accent",
  completed: "success",
  cancelled: "danger",
  no_show: "danger",
};

const STATUS_LABEL: Record<BookingStatus, string> = {
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No show",
};

const PAGE_SIZE = 12;

export function AdminTable({ bookings }: { bookings: Booking[] }) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<BookingStatus | "all">("all");
  const [serviceId, setServiceId] = React.useState<string>("all");
  const [page, setPage] = React.useState(0);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (status !== "all" && b.status !== status) return false;
      if (serviceId !== "all" && b.serviceId !== serviceId) return false;
      if (needle) {
        const hay = `${b.customerName} ${b.customerEmail} ${b.ref}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [bookings, query, status, serviceId]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const rows = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  async function cancel(booking: Booking) {
    setBusyId(booking.id);
    setActionError(null);
    try {
      const res = await fetch(`/api/bookings/${booking.id}/status`, {
        method: "POST",
        signal: AbortSignal.timeout(15_000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });

      // Refreshing on a failed request repaints the same row still marked
      // confirmed and tells the operator nothing. Say what happened.
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionError(
          data.error ?? `Could not cancel ${booking.ref}. Please try again.`,
        );
        return;
      }

      router.refresh();
    } catch {
      setActionError(
        `Could not reach the server to cancel ${booking.ref}. Check your connection.`,
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search by name, email, or reference"
          placeholder="Search name, email, or reference"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          className="max-w-xs"
        />
        <Select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as BookingStatus | "all");
            setPage(0);
          }}
          className="max-w-40"
        >
          <option value="all">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by service"
          value={serviceId}
          onChange={(e) => {
            setServiceId(e.target.value);
            setPage(0);
          }}
          className="max-w-44"
        >
          <option value="all">All services</option>
          {SERVICES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <span className="tnum ml-auto self-center text-xs text-subtle">
          {filtered.length} of {bookings.length}
        </span>
      </div>

      {actionError && (
        <p
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-text"
        >
          {actionError}
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={<CalendarSearch className="size-5" aria-hidden />}
          title="No appointments match"
          body="Nothing fits those filters. Clear the search or widen the status to see the rest of the calendar."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery("");
                setStatus("all");
                setServiceId("all");
                setPage(0);
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          {/* Wide content scrolls inside its own container so the page never
              scrolls sideways on a phone. */}
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[46rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <Th>Ref</Th>
                  <Th>When</Th>
                  <Th>Customer</Th>
                  <Th>Service</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((b) => (
                  <tr
                    key={b.id}
                    className="border-b border-line transition-colors duration-150 last:border-0 hover:bg-raised"
                  >
                    <Td>
                      <span className="font-mono text-xs text-muted">{b.ref}</span>
                    </Td>
                    <Td>
                      <span className="tnum whitespace-nowrap">
                        {formatDate(b.startsAt)}, {formatTime(b.startsAt)}
                      </span>
                    </Td>
                    <Td>
                      <span className="block max-w-52 truncate text-text">
                        {b.customerName}
                      </span>
                      <span className="block max-w-52 truncate text-xs text-subtle">
                        {b.customerEmail}
                      </span>
                    </Td>
                    <Td>
                      <span className="whitespace-nowrap text-muted">
                        {getService(b.serviceId).name}
                      </span>
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[b.status]}>
                        {STATUS_LABEL[b.status]}
                      </Badge>
                    </Td>
                    <Td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/documents/${b.ref}`}
                          aria-label={`Documents for ${b.ref}`}
                          className="inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-surface hover:text-text"
                        >
                          <FileText className="size-4" aria-hidden />
                        </Link>
                        {b.status === "confirmed" && (
                          <Button
                            variant="danger"
                            size="sm"
                            pending={busyId === b.id}
                            onClick={() => cancel(b)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <div className="flex items-center justify-between gap-3">
              <span className="tnum text-xs text-subtle">
                Page {current + 1} of {pages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={current === 0}
                  onClick={() => setPage(current - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={current >= pages - 1}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function Th({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={`px-3 py-2 text-xs font-medium uppercase tracking-wide text-subtle ${className}`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={`px-3 py-3 align-top ${className}`}>{children}</td>;
}
