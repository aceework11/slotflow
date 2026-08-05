"use client";

import { Printer } from "lucide-react";
import { Button } from "./ui";

/** Print to PDF is the browser's job. The print stylesheet does the layout. */
export function PrintButton({ className }: { className?: string }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      className={className}
      onClick={() => window.print()}
    >
      <Printer className="size-3.5" aria-hidden />
      Print or save as PDF
    </Button>
  );
}
