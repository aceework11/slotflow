"use client";

import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "slotflow-theme";

/**
 * No React state here on purpose. The icon is driven entirely by the `dark`
 * class the inline bootstrap script already put on <html>, so there is no
 * effect to sync, no hydration mismatch, and no icon flash on first paint.
 */
export function ThemeToggle() {
  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Storage blocked in private browsing. The toggle still works for this
      // page view, it just will not persist.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex size-9 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-text"
    >
      <Sun className="hidden size-4 dark:block" aria-hidden />
      <Moon className="size-4 dark:hidden" aria-hidden />
      <span className="sr-only dark:hidden">Switch to dark theme</span>
      <span className="sr-only hidden dark:inline">Switch to light theme</span>
    </button>
  );
}
