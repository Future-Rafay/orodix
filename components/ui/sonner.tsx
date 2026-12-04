"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

/** App-wide toast host. Call `toast.success(...)` / `toast.error(...)` from "sonner". */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: "!rounded-lg !border-border !bg-popover !text-popover-foreground !shadow-overlay",
          description: "!text-muted-foreground",
        },
      }}
      {...props}
    />
  );
}
