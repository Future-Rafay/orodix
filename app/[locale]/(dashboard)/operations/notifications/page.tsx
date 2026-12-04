import { getTranslations } from "next-intl/server";

import { DataTable } from "@/components/layout/data-table";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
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
        <Card>
          <CardHeader>
            <CardTitle>{t("templateTitle")}</CardTitle>
            <CardDescription>{t("templateDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createNotificationTemplateAction} className="grid gap-4 md:grid-cols-2">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="tenantId" value={currentTenant.id} />
              <Input name="eventKey" placeholder={t("eventKey")} />
              <Select name="templateLocale">
                <option value="en">en</option>
                <option value="de">de</option>
                <option value="fr">fr</option>
              </Select>
              <Select name="channel">
                <option value="email">email</option>
                <option value="internal">internal</option>
                <option value="sms">sms</option>
                <option value="webhook">webhook</option>
              </Select>
              <Input name="subject" placeholder={t("subject")} />
              <Textarea name="body" placeholder={t("body")} className="md:col-span-2" />
              <Button type="submit">{t("createTemplateAction")}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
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

      <Card>
        <CardHeader>
          <CardTitle>{t("templatesTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={templates}
            rowKey={(template) => template.id}
            emptyState={<EmptyState title={t("emptyTemplates")} description={t("templateDescription")} />}
            columns={[
              { key: "event", header: t("columns.event"), mobile: "title", cell: (template) => template.event_key },
              { key: "locale", header: t("columns.locale"), cell: (template) => template.locale },
              { key: "channel", header: t("columns.channel"), cell: (template) => template.channel },
              { key: "subject", header: t("columns.subject"), cell: (template) => template.subject || "-" },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("logTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={deliveries}
            rowKey={(delivery) => delivery.id}
            emptyState={<EmptyState title={t("emptyDeliveries")} description={t("eventDescription")} />}
            columns={[
              { key: "channel", header: t("columns.channel"), mobile: "title", cell: (delivery) => delivery.channel },
              { key: "recipient", header: t("columns.recipient"), cell: (delivery) => delivery.recipient || "-" },
              { key: "status", header: t("columns.status"), cell: (delivery) => delivery.status },
              { key: "created", header: t("columns.created"), cell: (delivery) => new Date(delivery.created_at).toLocaleString(locale) },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
