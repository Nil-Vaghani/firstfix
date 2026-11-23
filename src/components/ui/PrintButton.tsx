"use client";

import { Printer } from "lucide-react";
import { Button } from "./Button";

interface PrintButtonProps {
  label?: string;
  className?: string;
}

export function PrintButton({ label = "Print / Export", className }: PrintButtonProps) {
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={() => window.print()}
      className={`no-print inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900 border-slate-300 py-1.5 px-3 text-xs ${className ?? ""}`}
    >
      <Printer className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
      {label}
    </Button>
  );
}
