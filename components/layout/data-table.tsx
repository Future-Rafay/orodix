import type { ReactNode } from "react";

import { EmptyState } from "@/components/layout/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TableWrapper,
} from "@/components/ui/table";

type DataTableColumn<T> = {
  key: string;
  header: ReactNode;
  className?: string;
  cell: (row: T, index: number) => ReactNode;
};

type DataTableProps<T> = {
  columns: Array<DataTableColumn<T>>;
  data: T[];
  totalCount?: number;
  filters?: ReactNode;
  onFilterChange?: ReactNode;
  rowActions?: (row: T, index: number) => ReactNode;
  loadingState?: ReactNode;
  emptyState?: ReactNode;
  pagination?: ReactNode;
};

export function DataTable<T>({
  columns,
  data,
  totalCount,
  filters,
  onFilterChange,
  rowActions,
  loadingState,
  emptyState,
  pagination,
}: DataTableProps<T>) {
  if (loadingState) {
    return <>{loadingState}</>;
  }

  if (data.length === 0) {
    return (
      <>
        {filters || onFilterChange ? <div className="space-y-3">{filters}{onFilterChange}</div> : null}
        {emptyState ?? <EmptyState title="" description="" />}
      </>
    );
  }

  return (
    <div className="space-y-4">
      {filters || onFilterChange ? <div className="space-y-3">{filters}{onFilterChange}</div> : null}
      <TableWrapper>
        <Table>
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableHeaderCell key={column.key} className={column.className}>
                  {column.header}
                </TableHeaderCell>
              ))}
              {rowActions ? <TableHeaderCell>Actions</TableHeaderCell> : null}
            </TableRow>
          </TableHead>
          <TableBody>
            {data.map((row, index) => (
              <TableRow key={index}>
                {columns.map((column) => (
                  <TableCell key={column.key} className={column.className}>
                    {column.cell(row, index)}
                  </TableCell>
                ))}
                {rowActions ? <TableCell>{rowActions(row, index)}</TableCell> : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrapper>
      {pagination ? (
        pagination
      ) : totalCount !== undefined ? (
        <div className="text-sm text-[var(--muted-foreground)]">{totalCount}</div>
      ) : null}
    </div>
  );
}
