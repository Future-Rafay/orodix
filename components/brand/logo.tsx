import { cn } from "@/lib/utils";

type LogoProps = {
  /** "mark" for tight spots (collapsed nav, POS), "full" adds the wordmark. */
  variant?: "mark" | "full";
  className?: string;
};

/**
 * Orodix mark: one ring (the shared platform and ledger) with a node docked on it
 * (each sales channel: invoices, POS, storefront). Same shape as app/icon.svg.
 */
export function Logo({ variant = "full", className }: LogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-foreground",
        className,
      )}
    >
      <svg
        viewBox="0 0 32 32"
        aria-hidden={variant === "full"}
        role="img"
        className="size-8 shrink-0"
      >
        {variant === "mark" ? <title>Orodix</title> : null}
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path
          d="M23.05 13.43A7.5 7.5 0 1 1 18.57 8.95"
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="stroke-primary-foreground"
        />
        <circle
          cx="21.3"
          cy="10.7"
          r="2.4"
          className="fill-primary-foreground"
        />
      </svg>
      {variant === "full" ? (
        <span className="text-lg leading-none font-semibold tracking-tight">
          Orodix
        </span>
      ) : null}
    </span>
  );
}
