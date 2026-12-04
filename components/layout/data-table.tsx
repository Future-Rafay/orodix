import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { EmptyState } from "@/components/layout/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type DataTableColumn<T> = {
  key: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  align?: "left" | "right";
  className?: string;
  /**
   * Phone card layout: "title" is the card heading, "badge" sits top-right (status),
   * "field" shows as label: value (default), "hidden" is left out on phones.
   */
  mobile?: "title" | "badge" | "field" | "hidden";
};

type DataTableProps<T> = {
  columns: Array<DataTableColumn<T>>;
  data: T[];
  rowKey: (row: T, index: number) => string;
  rowActions?: (row: T, index: number) => ReactNode;
  loading?: boolean;
  emptyState?: ReactNode;
  footer?: ReactNode;
};

/**
 * Business table: a real table from md (768px), cards below it so nothing scrolls sideways on phones.
 * Works in server and client components.
 */
export function DataTable<T>({ columns, data, rowKey, rowActions, loading, emptyState, footer }: DataTableProps<T>) {
  const t = useTranslations("Ui");

  if (loading) {
    return <TableSkeleton columns={columns.length} />;
  }

  if (data.length === 0) {
    return <>{emptyState ?? <EmptyState title="" description="" />}</>;
  }

  const titleColumn = columns.find((column) => column.mobile === "title") ?? columns[0];
  const badgeColumn = columns.find((column) => column.mobile === "badge");
  const fieldColumns = columns.filter(
    (column) => column !== titleColumn && column !== badgeColumn && column.mobile !== "hidden",
  );

  return (
    <div className="space-y-4">
      <TableWrapper className="hidden md:block">
        <Table>
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableHeaderCell key={column.key} className={cn(column.align === "right" && "text-right", column.className)}>
                  {column.header}
                </TableHeaderCell>
              ))}
              {rowActions ? (
                <TableHeaderCell className="w-12">
                  <span className="sr-only">{t("actions")}</span>
                </TableHeaderCell>
              ) : null}
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((row, index) => (
              <TableRow key={rowKey(row, index)}>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    className={cn(column.align === "right" && "numeric-cell", column.className)}
                  >
                    {column.cell(row, index)}
                  </TableCell>
                ))}
                {rowActions ? <TableCell className="text-right">{rowActions(row, index)}</TableCell> : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrapper>

      <ul className="space-y-2 md:hidden">
        {data.map((row, index) => (
          <li key={rowKey(row, index)} className="rounded-lg border border-border bg-card p-4 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 font-medium">{titleColumn.cell(row, index)}</div>
              <div className="flex shrink-0 items-center gap-1">
                {badgeColumn ? badgeColumn.cell(row, index) : null}
                {rowActions ? rowActions(row, index) : null}
              </div>
            </div>
            {fieldColumns.length ? (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {fieldColumns.map((column) => (
                  <div key={column.key} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{column.header}</dt>
                    <dd className={cn("truncate", column.align === "right" && "tabular-nums")}>{column.cell(row, index)}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </li>
        ))}
      </ul>

      {footer}
    </div>
  );
}

export function TableSkeleton({ columns = 5, rows = 6 }: { columns?: number; rows?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-xs">
      <div className="flex gap-4 border-b border-border bg-muted/60 px-4 py-3">
        {Array.from({ length: columns }, (_, index) => (
          <Skeleton key={index} className="h-3 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex gap-4 border-b border-border px-4 py-4 last:border-b-0">
          {Array.from({ length: columns }, (_, index) => (
            <Skeleton key={index} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
