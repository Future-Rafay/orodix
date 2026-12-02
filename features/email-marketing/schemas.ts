import { z } from "zod";

import { locales } from "@/lib/i18n";

const translationSchema = z.object({
  locale: z.enum(locales),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20000),
});

export const campaignDraftSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    defaultLocale: z.enum(locales),
    translations: z.array(translationSchema).min(1).max(locales.length),
  })
  .refine((value) => new Set(value.translations.map((entry) => entry.locale)).size === value.translations.length, {
    message: "duplicate-locale",
    path: ["translations"],
  })
  .refine((value) => value.translations.some((entry) => entry.locale === value.defaultLocale), {
    message: "default-locale-missing",
    path: ["defaultLocale"],
  });

export const audienceSchema = z.object({
  customerGroupId: z.union([z.uuid(), z.literal("")]).optional(),
  locale: z.union([z.enum(locales), z.literal("")]).optional(),
});

export type CampaignDraftValues = z.infer<typeof campaignDraftSchema>;
export type AudienceFilters = z.infer<typeof audienceSchema>;
