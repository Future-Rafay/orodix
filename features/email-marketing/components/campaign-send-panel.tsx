"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { resumeCampaignAction, sendCampaignAction, sendCampaignTestAction } from "@/features/email-marketing/actions";
import type { AudienceFilters } from "@/features/email-marketing/schemas";
import type { Locale } from "@/lib/i18n";

type CampaignSendPanelProps = {
  tenantId: string;
  campaignId: string;
  mode: "draft" | "resume";
  audienceCount?: number;
  filters?: AudienceFilters;
};

export function CampaignSendPanel({ tenantId, campaignId, mode, audienceCount = 0, filters = {} }: CampaignSendPanelProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("EmailMarketing");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  // Unknown codes are provider messages (e.g. "API key is invalid"): show them so the cause is visible.
  const errorText = (code: string) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : `${t("errors.generic")} (${code})`);
  const showCounts = (counts?: { sent: number; failed: number; cancelled: number }) =>
    setMessage({ tone: "success", text: t("send.result", counts ?? { sent: 0, failed: 0, cancelled: 0 }) });

  function sendTest() {
    setMessage(null);
    startTransition(async () => {
      const result = await sendCampaignTestAction({ tenantId, campaignId, locale });
      setMessage(result.ok ? { tone: "success", text: t("send.testSent", { email: result.data?.email ?? "" }) } : { tone: "error", text: errorText(result.error) });
    });
  }

  function send() {
    setConfirmOpen(false);
    setMessage(null);
    startTransition(async () => {
      const result = mode === "draft" ? await sendCampaignAction({ locale, tenantId, campaignId, filters }) : await resumeCampaignAction({ locale, tenantId, campaignId });
      if (result.ok) showCounts(result.data);
      else setMessage({ tone: "error", text: errorText(result.error) });
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {mode === "draft" ? (
          <>
            <Button type="button" variant="secondary" onClick={sendTest} disabled={isPending}>
              {t("send.test")}
            </Button>
            <Button type="button" onClick={() => setConfirmOpen(true)} disabled={isPending || audienceCount === 0}>
              {isPending ? t("send.sending") : t("send.send", { count: audienceCount })}
            </Button>
          </>
        ) : (
          <Button type="button" variant="secondary" onClick={() => setConfirmOpen(true)} disabled={isPending}>
            {isPending ? t("send.sending") : t("send.resume")}
          </Button>
        )}
      </div>

      {message ? (
        <p role="status" className={message.tone === "error" ? "rounded-2xl bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]" : "rounded-2xl bg-[var(--muted)] px-4 py-3 text-sm"}>
          {message.text}
        </p>
      ) : null}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={mode === "draft" ? t("send.confirmTitle") : t("send.resumeTitle")}
        description={mode === "draft" ? t("send.confirmDescription", { count: audienceCount }) : t("send.resumeDescription")}
      >
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)}>
            {t("send.cancel")}
          </Button>
          <Button type="button" onClick={send}>
            {mode === "draft" ? t("send.confirm") : t("send.resume")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
