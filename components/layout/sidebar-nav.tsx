"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  ReceiptText,
  Wallet,
  BellRing,
  Package2,
  Shapes,
  Users,
  Building2,
  Store,
  Landmark,
  CalendarRange,
  FileStack,
  BadgeSwissFranc,
  SwatchBook,
  UsersRound,
  Tags,
  Warehouse,
  PackagePlus,
  MapPinned,
  ClipboardList,
  HandCoins,
  ArrowRightLeft,
  Undo2,
  TicketPercent,
  BarChart3,
  CircleDollarSign,
  BoxesIcon,
  FileChartColumn,
  ShieldCheck,
  Languages,
  Mail,
  CreditCard,
  Gauge,
  TabletSmartphone,
  SlidersHorizontal,
  BookOpenText,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { navigationGroups } from "@/lib/navigation";
import { withLocale } from "@/lib/routes";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const iconMap = {
  dashboard: LayoutGrid,
  pos: TabletSmartphone,
  invoices: ReceiptText,
  payments: Wallet,
  reminders: BellRing,
  items: Package2,
  categories: Shapes,
  taxProfiles: Landmark,
  productGrouping: SwatchBook,
  customers: Users,
  customerGroups: UsersRound,
  pricingRules: Tags,
  emailCampaigns: Mail,
  stockOverview: Warehouse,
  adjustments: PackagePlus,
  locations: MapPinned,
  operationsOverview: ClipboardList,
  fulfillment: ClipboardList,
  reservations: HandCoins,
  transfers: ArrowRightLeft,
  returns: Undo2,
  promotions: TicketPercent,
  notifications: BellRing,
  salesReports: BarChart3,
  receivables: CircleDollarSign,
  stockReports: BoxesIcon,
  taxReports: FileChartColumn,
  company: Building2,
  branches: Store,
  paymentTerms: CalendarRange,
  templates: FileStack,
  usersRoles: ShieldCheck,
  languages: Languages,
  emailSettings: Mail,
  helpEditor: BookOpenText,
  posSettings: SlidersHorizontal,
  subscriptionPlan: BadgeSwissFranc,
  subscriptionUsage: Gauge,
  subscriptionBilling: CreditCard,
} as const;

type SidebarNavProps = {
  locale: Locale;
};

export function SidebarNav({ locale }: SidebarNavProps) {
  const pathname = usePathname();
  const t = useTranslations();

  return (
    <div className="sticky top-5 flex h-[calc(100vh-2.5rem)] flex-col gap-6">
      <div className="space-y-2 px-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[var(--muted-foreground)]">
              Orodix
            </p>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--sidebar-foreground)]">
              Commerce Admin
            </h1>
          </div>
          <Badge variant="soft">v1</Badge>
        </div>
        <p className="max-w-[15rem] text-sm leading-6 text-[var(--muted-foreground)]">
          {t("Shell.sidebarDescription")}
        </p>
      </div>

      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto pr-1">
        {navigationGroups.map((group) => (
          <div key={group.key} className="space-y-2">
            <p className="px-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
              {t(group.labelKey)}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = iconMap[item.icon];
                const href = withLocale(locale, item.href) as Route;
                const isActive =
                  pathname === href || (item.href !== "/dashboard" && pathname.startsWith(`${href}/`));

                return (
                  <Link
                    key={item.key}
                    href={href}
                    className={cn(
                      "group flex min-h-11 items-center gap-3 rounded-2xl px-3 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-white text-[var(--foreground)] shadow-sm"
                        : "text-[var(--muted-foreground)] hover:bg-white/80 hover:text-[var(--foreground)]",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-xl border transition-colors",
                        isActive
                          ? "border-transparent bg-[var(--accent)] text-[var(--accent-foreground)]"
                          : "border-transparent bg-transparent text-[var(--muted-foreground)] group-hover:bg-[var(--muted)]",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{t(item.labelKey)}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );
}
