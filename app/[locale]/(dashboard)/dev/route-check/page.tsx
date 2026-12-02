import type { Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { buttonVariants } from "@/components/ui/button";
import { isLocale, type Locale } from "@/lib/i18n";
import { routeCheckDefinitions, withLocale } from "@/lib/routes";

type RouteCheckPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function RouteCheckPage({ params }: RouteCheckPageProps) {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  await requireCurrentTenantContext(locale);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Route check</h1>
        <p className="text-sm text-[var(--muted-foreground)]">Development-only canonical route list based on current route constants.</p>
      </div>
      <div className="overflow-hidden rounded-2xl border bg-white/88">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--muted)] text-xs uppercase text-[var(--muted-foreground)]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">URL</th>
              <th className="px-4 py-3">Static route</th>
              <th className="px-4 py-3">Open</th>
            </tr>
          </thead>
          <tbody>
            {routeCheckDefinitions.map((route) => {
              const href = withLocale(locale, route.path) as Route;

              return (
                <tr key={route.name} className="border-t">
                  <td className="px-4 py-3 font-medium">{route.name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{href}</td>
                  <td className={route.exists ? "px-4 py-3 text-emerald-700" : "px-4 py-3 text-[var(--danger)]"}>
                    {route.exists ? "exists" : "missing"}
                  </td>
                  <td className="px-4 py-3">
                    {route.exists ? (
                      <Link href={href} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                        Open
                      </Link>
                    ) : (
                      <span className="text-xs text-[var(--muted-foreground)]">No page</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
