import { z } from "zod";

import { locales } from "@/lib/i18n";

export const onboardingSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(80),
  defaultCurrency: z.string().trim().min(3).max(3),
  defaultLocale: z.enum(locales),
  branchName: z.string().trim().min(2).max(120),
});

export type OnboardingValues = z.infer<typeof onboardingSchema>;

export const companySettingsSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  legalName: z.string().trim().min(2).max(160),
  taxNumber: z.string().trim().max(80).optional().or(z.literal("")),
  registrationNumber: z.string().trim().max(80).optional().or(z.literal("")),
  email: z.email(),
  phone: z.string().trim().min(2).max(40),
  website: z.url().optional().or(z.literal("")),
  defaultCurrency: z.string().trim().length(3),
  timezone: z.string().trim().min(2).max(80),
  defaultLocale: z.enum(locales),
  addressLine1: z.string().trim().min(2).max(160),
  addressLine2: z.string().trim().max(160).optional().or(z.literal("")),
  city: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(2).max(24),
  country: z.string().trim().min(2).max(80),
  invoiceTermsDefault: z.string().trim().max(1000).optional().or(z.literal("")),
  defaultPaymentTermId: z.string().uuid().nullable().optional(),
  paymentInstructions: z.string().trim().max(2000).optional().or(z.literal("")),
  logoPath: z.string().trim().max(255).optional().or(z.literal("")),
});

export type CompanySettingsValues = z.input<typeof companySettingsSchema>;
