import type { Route } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { createTransferAction } from "@/features/operations/actions";
import { getOperationsLookups, listTransfers } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buildLocalePath } from "@/lib/auth/paths";
import { isLocale, type Locale } from "@/lib/i18n";

type TransfersPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function TransfersPage({ params }: TransfersPageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.transfers");
  const [transfers, lookups] = await Promise.all([
    listTransfers(currentTenant.id),
    getOperationsLookups(currentTenant.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("createTitle")}</CardTitle>
          <CardDescription>{t("createDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={createTransferAction} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="tenantId" value={currentTenant.id} />
            <select name="fromBranchId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              {lookups.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
            <select name="toBranchId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              {lookups.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
            <select name="fromLocationId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              <option value="">{t("unassigned")}</option>
              {lookups.locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </select>
            <select name="toLocationId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              <option value="">{t("unassigned")}</option>
              {lookups.locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </select>
            <select name="itemId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              {lookups.items.map((item) => <option key={item.id} value={item.id}>{item.sku}</option>)}
            </select>
            <Input name="quantityRequested" type="number" min="0.001" step="0.001" placeholder={t("quantityRequested")} />
            <Input name="notes" placeholder={t("notes")} />
            <Button type="submit">{t("createAction")}</Button>
          </form>
        </CardContent>
      </Card>

      {transfers.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.from")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.to")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.open")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {transfers.map((transfer) => (
                <TableRow key={transfer.id}>
                  <TableCell>{Array.isArray(transfer.from_branch) ? transfer.from_branch[0]?.name : ""}</TableCell>
                  <TableCell>{Array.isArray(transfer.to_branch) ? transfer.to_branch[0]?.name : ""}</TableCell>
                  <TableCell>{transfer.status}</TableCell>
                  <TableCell>
                    <Link
                      href={buildLocalePath(locale, `/operations/transfers/${transfer.id}`) as Route}
                      className={buttonVariants({ variant: "secondary" })}
                    >
                      {t("open")}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}
    </div>
  );
}
