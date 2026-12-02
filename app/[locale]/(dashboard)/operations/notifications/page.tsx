import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableWrapper } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { createNotificationTemplateAction, triggerNotificationEventAction } from "@/features/operations/actions";
import { listNotificationDeliveries, listNotificationTemplates } from "@/features/operations/server/repository";
import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { isLocale, type Locale } from "@/lib/i18n";

type NotificationsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function NotificationsPage({ params }: NotificationsPageProps) {
  const localeParam = (await params).locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const { currentTenant } = await requireCurrentTenantContext(locale);
  const t = await getTranslations("Operations.notifications");
  const [templates, deliveries] = await Promise.all([
    listNotificationTemplates(currentTenant.id),
    listNotificationDeliveries(currentTenant.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("templateTitle")}</CardTitle>
            <CardDescription>{t("templateDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createNotificationTemplateAction} className="grid gap-4 md:grid-cols-2">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <Input name="eventKey" placeholder={t("eventKey")} />
              <select name="templateLocale" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
                <option value="en">en</option>
                <option value="de">de</option>
                <option value="fr">fr</option>
              </select>
              <select name="channel" className="h-11 rounded-xl border border-[var(--border)] px-3 text-sm">
                <option value="email">email</option>
                <option value="internal">internal</option>
                <option value="sms">sms</option>
                <option value="webhook">webhook</option>
              </select>
              <Input name="subject" placeholder={t("subject")} />
              <Textarea name="body" placeholder={t("body")} className="md:col-span-2" />
              <Button type="submit">{t("createTemplateAction")}</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-white/70 bg-white/88">
          <CardHeader>
            <CardTitle>{t("eventTitle")}</CardTitle>
            <CardDescription>{t("eventDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={triggerNotificationEventAction} className="grid gap-4 md:grid-cols-2">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <Input name="eventKey" placeholder={t("eventKey")} />
              <Input name="recipient" placeholder={t("recipient")} />
              <Button type="submit">{t("triggerAction")}</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("templatesTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {templates.length === 0 ? (
            <EmptyState title={t("emptyTemplates")} description={t("templateDescription")} />
          ) : (
            <TableWrapper>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>{t("columns.event")}</TableHeaderCell>
                    <TableHeaderCell>{t("columns.locale")}</TableHeaderCell>
                    <TableHeaderCell>{t("columns.channel")}</TableHeaderCell>
                    <TableHeaderCell>{t("columns.subject")}</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {templates.map((template) => (
                    <TableRow key={template.id}>
                      <TableCell>{template.event_key}</TableCell>
                      <TableCell>{template.locale}</TableCell>
                      <TableCell>{template.channel}</TableCell>
                      <TableCell>{template.subject || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrapper>
          )}
        </CardContent>
      </Card>

      <Card className="border-white/70 bg-white/88">
        <CardHeader>
          <CardTitle>{t("logTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {deliveries.length === 0 ? (
            <EmptyState title={t("emptyDeliveries")} description={t("eventDescription")} />
          ) : (
            <TableWrapper>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>{t("columns.channel")}</TableHeaderCell>
                    <TableHeaderCell>{t("columns.recipient")}</TableHeaderCell>
                    <TableHeaderCell>{t("columns.status")}</TableHeaderCell>
                    <TableHeaderCell>{t("columns.created")}</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {deliveries.map((delivery) => (
                    <TableRow key={delivery.id}>
                      <TableCell>{delivery.channel}</TableCell>
                      <TableCell>{delivery.recipient || "-"}</TableCell>
                      <TableCell>{delivery.status}</TableCell>
                      <TableCell>{new Date(delivery.created_at).toLocaleString(locale)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrapper>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
