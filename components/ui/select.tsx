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
          "select-chevron flex h-10 appearance-none py-2 pr-9",
          className,
        )}
        {...props}
      />
    );
  },
);

Select.displayName = "Select";
