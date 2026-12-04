import * as React from "react";

import { fieldClassName } from "@/components/ui/field-styles";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => {
    return <textarea ref={ref} className={cn(fieldClassName, "flex min-h-28 py-2", className)} {...props} />;
  },
);

Textarea.displayName = "Textarea";
