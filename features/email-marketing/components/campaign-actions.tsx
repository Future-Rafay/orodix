"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { duplicateCampaignAction, excludeRecipientAction } from "@/features/email-marketing/actions";
import type { Locale } from "@/lib/i18n";

export function DuplicateCampaignButton({ tenantId, campaignId }: { tenantId: string; campaignId: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("EmailMarketing");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            // Redirects to the new draft on success.
            const result = await duplicateCampaignAction({ locale, tenantId, campaignId });
            if (result && !result.ok) setError(t.has(`errors.${result.error}`) ? t(`errors.${result.error}`) : t("errors.generic"));
          })
        }
      >
        {t("detail.duplicate")}
      </Button>
      {error ? <span className="text-sm text-[var(--danger)]">{error}</span> : null}
    </>
  );
}

export function ExcludeRecipientButton({ tenantId, campaignId, recipientId, email }: { tenantId: string; campaignId: string; recipientId: string; email: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("EmailMarketing");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <Button type="button" size="sm" variant="outline" className="border-[var(--danger)] text-[var(--danger)]" onClick={() => setOpen(true)}>
        {t("results.exclude")}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("results.excludeTitle")} description={t("results.excludeDescription", { email })}>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t("send.cancel")}
          </Button>
          <Button
            type="button"
            className="bg-[var(--danger)] hover:bg-[var(--danger)]"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await excludeRecipientAction({ locale, tenantId, campaignId, recipientId });
                setOpen(false);
                router.refresh();
              })
            }
          >
            {t("results.exclude")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
