import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { createCouponCodeAction, createPromotionAction } from "@/features/operations/actions";
import { listCouponCodes, listPromotions } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type PromotionsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function PromotionsPage({ params }: PromotionsPageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.promotions");
  const [promotions, coupons] = await Promise.all([
    listPromotions(currentTenant.id),
    listCouponCodes(currentTenant.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("createTitle")}</CardTitle>
            <CardDescription>{t("createDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createPromotionAction} className="grid gap-4 md:grid-cols-2">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <Input name="name" placeholder={t("name")} />
              <Input name="code" placeholder={t("code")} />
              <Input name="priority" type="number" min="0" defaultValue="100" />
              <select name="exclusivityMode" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
                <option value="combinable">combinable</option>
                <option value="exclusive">exclusive</option>
              </select>
              <select name="discountType" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
                <option value="percent">percent</option>
                <option value="fixed">fixed</option>
              </select>
              <Input name="discountValue" type="number" min="0.01" step="0.01" placeholder={t("discountValue")} />
              <Input name="minSubtotal" type="number" min="0" step="0.01" placeholder={t("minSubtotal")} />
              <div className="flex items-center gap-3 text-sm">
                <label><input type="checkbox" name="channelScope" value="ecommerce" defaultChecked /> ecommerce</label>
                <label><input type="checkbox" name="channelScope" value="pos" /> pos</label>
                <label><input type="checkbox" name="channelScope" value="invoice" /> invoice</label>
              </div>
              <Button type="submit">{t("createAction")}</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("couponTitle")}</CardTitle>
            <CardDescription>{t("couponDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createCouponCodeAction} className="grid gap-4 md:grid-cols-2">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <select name="promotionId" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
                {promotions.map((promotion) => (
                  <option key={promotion.id} value={promotion.id}>{promotion.name}</option>
                ))}
              </select>
              <Input name="code" placeholder={t("couponCode")} />
              <Input name="usageLimit" type="number" min="1" placeholder={t("usageLimit")} />
              <Input name="perCustomerLimit" type="number" min="1" placeholder={t("perCustomerLimit")} />
              <Button type="submit">{t("couponAction")}</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {promotions.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyDescription")} />
      ) : (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{t("columns.name")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.scope")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.priority")}</TableHeaderCell>
                <TableHeaderCell>{t("columns.mode")}</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {promotions.map((promotion) => (
                <TableRow key={promotion.id}>
                  <TableCell>{promotion.name}</TableCell>
                  <TableCell>{promotion.channel_scope.join(", ")}</TableCell>
                  <TableCell>{promotion.priority}</TableCell>
                  <TableCell>{promotion.exclusivity_mode}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrapper>
      )}

      <Card className="border-white/70 bg-white/88">
        <CardHeader><CardTitle>{t("couponListTitle")}</CardTitle></CardHeader>
        <CardContent>
          {coupons.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">{t("couponEmpty")}</p>
          ) : (
            <div className="space-y-2">
              {coupons.map((coupon) => (
                <div key={coupon.id} className="rounded-2xl border border-[var(--border)] px-4 py-3 text-sm">
                  {coupon.code}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
