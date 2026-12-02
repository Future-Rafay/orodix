import * as React from "react";

import { cn } from "@/lib/utils";

export const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, ...props }, ref) => {
    return (
      <select
        ref={ref}
        className={cn(
          "flex h-11 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none transition-shadow focus-visible:ring-4 focus-visible:ring-[var(--ring)]",
          className,
        )}
        {...props}
      />
    );
  },
);

Select.displayName = "Select";
