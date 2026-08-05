"use client";

import { ErrorState } from "@/components/states";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 sm:px-6">
      <div className="w-full">
        <ErrorState
          title="This page could not load"
          body="Something failed on the server while building this view. Reloading usually clears it."
          onRetry={reset}
          retryLabel="Reload the page"
        />
        {error.digest && (
          <p className="mt-3 text-center font-mono text-xs text-subtle">
            Reference {error.digest}
          </p>
        )}
      </div>
    </main>
  );
}
