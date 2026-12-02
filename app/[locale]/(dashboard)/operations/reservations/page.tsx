import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { createReservationAction, releaseReservationAction } from "@/features/operations/actions";
import { getOperationsLookups, listReservations } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type ReservationPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function ReservationPage({ params }: ReservationPageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.reservations");
  const [reservations, lookups] = await Promise.all([
    listReservations(currentTenant.id),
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
          <form action={createReservationAction} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="tenantId" value={currentTenant.id} />
            <select name="itemId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              {lookups.items.map((item) => (
                <option key={item.id} value={item.id}>{item.sku}</option>
              ))}
            </select>
            <select name="branchId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              {lookups.branches.map((branch) => (
                <option key={branch.id} value={branch.id}>{branch.name}</option>
              ))}
            </select>
            <select name="locationId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
              <option value="">{t("unassigned")}</option>
              {lookups.locations.map((location) => (
                <option key={location.id} value={location.id}>{location.name}</option>
              ))}
            </select>
            <Input name="reservedQuantity" type="number" min="0.001" step="0.001" placeholder={t("reservedQuantity")} />
            <Input name="sourceType" defaultValue="ecommerce_order" placeholder={t("sourceType")} />
            <Input name="expiresAt" type="datetime-local" />
            <Input name="notes" placeholder={t("notes")} />
            <Button type="submit">{t("createAction")}</Button>
          </form>
        </CardContent>
      </Card>

      {reservations.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.item")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.branch")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.source")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.quantity")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.release")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {reservations.map((reservation) => (
                <TableRow key={reservation.id}>
                  <TableCell>{Array.isArray(reservation.item) ? reservation.item[0]?.sku : ""}</TableCell>
                  <TableCell>{Array.isArray(reservation.branch) ? reservation.branch[0]?.name : ""}</TableCell>
                  <TableCell>{reservation.source_type}</TableCell>
                  <TableCell>{reservation.reserved_quantity}</TableCell>
                  <TableCell>{reservation.status}</TableCell>
                  <TableCell>
                    <form action={releaseReservationAction} className="flex items-center gap-2">
                      <input type="hidden" name="locale" value={locale} />
                      <input type="hidden" name="tenantId" value={currentTenant.id} />
                      <input type="hidden" name="reservationId" value={reservation.id} />
                      <Input name="releaseQuantity" type="number" min="0.001" step="0.001" className="max-w-28" />
                      <Button type="submit" size="sm">{t("releaseAction")}</Button>
                    </form>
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
