import { notFound } from "next/navigation";

import { requireCurrentTenantContext } from "@/features/tenant/server/current-tenant";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isLocale, type Locale } from "@/lib/i18n";

type SmokeStep = {
  step: string;
  ok: boolean;
  data?: unknown;
  error?: unknown;
};

type DbSmokeTestPageProps = {
  params: Promise<{ locale: string }>;
};

function serializeError(error: unknown) {
  if (!error || typeof error !== "object") {
    return error;
  }

  const candidate = error as { message?: string; code?: string; details?: string; hint?: string };
  return {
    message: candidate.message,
    code: candidate.code,
    details: candidate.details,
    hint: candidate.hint,
  };
}

export default async function DbSmokeTestPage({ params }: DbSmokeTestPageProps) {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const localeParam = (await params)?.locale ?? "en";
  const locale = (isLocale(localeParam) ? localeParam : "en") as Locale;
  const context = await requireCurrentTenantContext(locale);
  const supabase = await createSupabaseServerClient();
  const steps: SmokeStep[] = [];
  let insertedCategoryId: string | null = null;

  steps.push({
    step: "current user loaded",
    ok: Boolean(context.currentUserId),
    data: { userId: context.currentUserId, email: context.currentUserEmail },
  });
  steps.push({
    step: "current tenant loaded",
    ok: Boolean(context.currentTenant.id),
    data: { tenantId: context.currentTenant.id, role: context.currentMembershipRole },
  });

  const membership = await supabase
    .from("tenant_memberships")
    .select("tenant_id, role")
    .eq("tenant_id", context.currentTenant.id)
    .eq("user_id", context.currentUserId)
    .maybeSingle();
  steps.push({
    step: "can select tenant membership",
    ok: !membership.error && Boolean(membership.data),
    data: membership.data,
    error: serializeError(membership.error),
  });

  const smokeCode = `smoke-${context.currentUserId.slice(0, 8)}`;
  await supabase.from("catalog_categories").delete().eq("tenant_id", context.currentTenant.id).eq("code", smokeCode);
  const inserted = await supabase
    .from("catalog_categories")
    .insert({
      tenant_id: context.currentTenant.id,
      code: smokeCode,
      level: "category",
      parent_id: null,
      is_active: false,
      name_translations: { en: `Smoke ${smokeCode}`, de: "", fr: "" },
    })
    .select("id, tenant_id, code")
    .single();
  insertedCategoryId = inserted.data?.id ?? null;
  steps.push({
    step: "can insert test category",
    ok: !inserted.error && Boolean(insertedCategoryId),
    data: inserted.data,
    error: serializeError(inserted.error),
  });

  steps.push({
    step: "category translation payload stored",
    ok: !inserted.error && Boolean(insertedCategoryId),
    data: "catalog category translations are stored in catalog_categories.name_translations JSON in this schema",
  });

  if (insertedCategoryId) {
    const readBack = await supabase
      .from("catalog_categories")
      .select("id, tenant_id, code, name_translations")
      .eq("id", insertedCategoryId)
      .eq("tenant_id", context.currentTenant.id)
      .single();
    steps.push({
      step: "can read category back",
      ok: !readBack.error && Boolean(readBack.data),
      data: readBack.data,
      error: serializeError(readBack.error),
    });

    const deleted = await supabase
      .from("catalog_categories")
      .delete()
      .eq("id", insertedCategoryId)
      .eq("tenant_id", context.currentTenant.id)
      .select("id")
      .single();
    steps.push({
      step: "can delete test category",
      ok: !deleted.error && Boolean(deleted.data),
      data: deleted.data,
      error: serializeError(deleted.error),
    });
  } else {
    steps.push({ step: "can read category back", ok: false, error: "insert did not return an id" });
    steps.push({ step: "can delete test category", ok: false, error: "insert did not return an id" });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">DB smoke test</h1>
        <p className="text-sm text-[var(--muted-foreground)]">Development-only mutation visibility check.</p>
      </div>
      <div className="space-y-3">
        {steps.map((step) => (
          <div key={step.step} className="rounded-2xl border bg-white/88 p-4">
            <div className={step.ok ? "font-medium text-emerald-700" : "font-medium text-[var(--danger)]"}>
              {step.ok ? "OK" : "FAIL"}: {step.step}
            </div>
            <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--muted)] p-3 text-xs">
              {JSON.stringify({ data: step.data, error: step.error }, null, 2)}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
