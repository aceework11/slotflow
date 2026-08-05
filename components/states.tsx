import * as React from "react";
import { AlertTriangle, Inbox, RotateCw } from "lucide-react";
import { Button, Card } from "./ui";
import { cn } from "@/lib/utils";

/**
 * Loading, empty, and error states. Every view in this app ships all three.
 * They live here so a view cannot quietly skip one.
 */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton h-4 w-full", className)} aria-hidden />;
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-md border border-line bg-surface px-4 py-3"
        >
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="ml-auto h-3.5 w-20" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonGrid({ cells = 8 }: { cells?: number }) {
  return (
    <div
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
      aria-busy="true"
    >
      {Array.from({ length: cells }).map((_, i) => (
        <Skeleton key={i} className="h-10" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 border-dashed py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-raised text-subtle">
        {icon ?? <Inbox className="size-5" aria-hidden />}
      </span>
      <div>
        <p className="font-medium text-text">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body}</p>
      </div>
      {action}
    </Card>
  );
}

export function ErrorState({
  title = "Something broke",
  body,
  onRetry,
  retryLabel = "Try again",
}: {
  title?: string;
  body: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <Card
      role="alert"
      className="flex flex-col items-center gap-3 border-danger/30 bg-danger-soft py-10 text-center"
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-danger/10 text-danger">
        <AlertTriangle className="size-5" aria-hidden />
      </span>
      <div>
        <p className="font-medium text-text">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCw className="size-3.5" aria-hidden />
          {retryLabel}
        </Button>
      )}
    </Card>
  );
}
