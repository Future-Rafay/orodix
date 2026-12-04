import { TableSkeleton } from "@/components/layout/data-table";
import { Skeleton } from "@/components/ui/skeleton";

/** Shown by the dashboard loading.tsx while a page's data loads: header, filter bar, table. */
export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-16 w-full rounded-lg" />
      <TableSkeleton />
    </div>
  );
}
