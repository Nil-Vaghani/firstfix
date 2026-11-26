"use client";

import { Printer } from "lucide-react";
import { Button } from "./Button";

interface PrintButtonProps {
  label?: string;
  disabled?: boolean;
  disabledReason?: string;
  className?: string;
}

export function PrintButton({
  label = "Print / Export",
  disabled = false,
  disabledReason,
  className,
}: PrintButtonProps) {
  return (
    <div className="no-print inline-flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="secondary"
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        onClick={() => window.print()}
        className={`inline-flex items-center gap-1.5 font-medium text-ink border-border-hairline py-1.5 px-3 text-xs ${className ?? ""}`}
      >
        <Printer className="h-3.5 w-3.5 text-body" aria-hidden="true" />
        {label}
      </Button>
      {disabled && disabledReason && (
        <span className="text-xs text-body">{disabledReason}</span>
      )}
    </div>
  );
}
