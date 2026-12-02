export type MembershipRole = "owner" | "admin" | "manager" | "staff";

export type TenantSummary = {
  id: string;
  name: string;
  slug: string;
  defaultLocale: string;
};

export type BranchSummary = {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
};

export type CurrentTenantContextValue = {
  currentTenant: TenantSummary | null;
  currentMembershipRole: MembershipRole | null;
  currentBranch: BranchSummary | null;
  currentUserId: string | null;
  currentUserEmail: string | null;
  currentUserName: string | null;
};

export type TenantSettingsRecord = {
  id: string;
  name: string;
  slug: string;
  legal_name: string | null;
  tax_number: string | null;
  registration_number: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  default_currency: string;
  timezone: string;
  default_locale: string;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  postal_code: string | null;
  country: string | null;
  invoice_terms_default: string | null;
  default_payment_terms_id: string | null;
  payment_instructions: string | null;
  logo_path: string | null;
  updated_at: string | null;
};
