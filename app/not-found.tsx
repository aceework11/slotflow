import Link from "next/link";
import { FileQuestion } from "lucide-react";

import { SiteHeader, SiteFooter } from "@/components/shell";
import { EmptyState } from "@/components/states";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16 sm:px-6">
        <div className="w-full">
          <EmptyState
            icon={<FileQuestion className="size-5" aria-hidden />}
            title="Nothing here"
            body="That reference does not match any booking in the demo dataset. The store resets on a cold start, so a reference from an earlier session will not resolve."
            action={
              <Link
                href="/book"
                className="inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm font-medium text-accent-fg transition-colors duration-150 hover:bg-accent-hover"
              >
                Make a booking
              </Link>
            }
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
