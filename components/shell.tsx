import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { SHOP_NAME } from "@/lib/services";

const NAV = [
  { href: "/book", label: "Book", small: true },
  { href: "/intake", label: "Intake", small: true },
  { href: "/admin", label: "Admin", small: true },
  // Hidden on phones so the bar stays one line under 375px. The dashboard
  // links to it, so it is never stranded.
  { href: "/admin/events", label: "Events", small: false },
];

export function SiteHeader() {
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-text"
        >
          <span className="flex size-7 items-center justify-center rounded-md bg-accent text-accent-fg">
            <CalendarClock className="size-4" aria-hidden />
          </span>
          SlotFlow
        </Link>

        <nav aria-label="Main" className="ml-auto flex items-center gap-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-md px-2 py-1.5 text-sm whitespace-nowrap text-muted transition-colors duration-150 hover:bg-raised hover:text-text sm:px-3 ${
                item.small ? "" : "hidden sm:block"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="no-print mt-auto border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-subtle sm:px-6">
        <p>
          SlotFlow is a portfolio demo. {SHOP_NAME} is a fictional business and
          every booking shown here is sample data.
        </p>
        <p>
          Built by Accel at Acentra Automation. Source on{" "}
          <a
            href="https://github.com/aceework11/slotflow"
            className="text-accent-line underline underline-offset-2 hover:text-accent"
          >
            GitHub
          </a>
          .
        </p>
      </div>
    </footer>
  );
}

export function Page({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-text">
          {title}
        </h1>
        {lede && <p className="mt-1 max-w-2xl text-sm text-muted">{lede}</p>}
      </div>
      {children}
    </main>
  );
}
