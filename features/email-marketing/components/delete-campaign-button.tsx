"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { deleteCampaignDraftAction } from "@/features/email-marketing/actions";
import type { Locale } from "@/lib/i18n";

export function DeleteCampaignButton({ tenantId, campaignId }: { tenantId: string; campaignId: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("EmailMarketing");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function confirmDelete() {
    setError(null);
    startTransition(async () => {
      // Redirects to the campaign list on success.
      const result = await deleteCampaignDraftAction({ locale, tenantId, campaignId });
      if (result && !result.ok) {
        setOpen(false);
        setError(t.has(`errors.${result.error}`) ? t(`errors.${result.error}`) : t("errors.generic"));
      }
    });
  }

  return (
    <>
      <Button type="button" variant="outline" className="border-[var(--danger)] text-[var(--danger)]" onClick={() => setOpen(true)} disabled={isPending}>
        {t("danger.delete")}
      </Button>
      {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
      <Modal open={open} onClose={() => setOpen(false)} title={t("danger.confirmTitle")} description={t("danger.confirmDescription")}>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t("send.cancel")}
          </Button>
          <Button type="button" className="bg-[var(--danger)] hover:bg-[var(--danger)]" onClick={confirmDelete} disabled={isPending}>
            {t("danger.confirm")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
