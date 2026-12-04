import * as React from "react";

import { fieldClassName } from "@/components/ui/field-styles";
import { cn } from "@/lib/utils";

/** Native select on purpose: works with react-hook-form `register` and keyboard type-ahead. */
export const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, ...props }, ref) => {
    return (
      <select
        ref={ref}
        className={cn(
          fieldClassName,
          "flex h-10 appearance-none bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%236b7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-[length:16px] bg-[position:right_0.75rem_center] bg-no-repeat py-2 pr-9",
          className,
        )}
        {...props}
      />
    );
  },
);

Select.displayName = "Select";
